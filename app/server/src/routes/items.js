import express from 'express';
import multer from 'multer';
import {
  ITEM_CATEGORIES,
  POST_TYPES,
} from '../repositories/appwriteItemRepository.js';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      const err = new Error('Only JPG, PNG, WEBP, and GIF images are allowed.');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

function validateCreatePayload(body = {}) {
  const itemName = typeof body.itemName === 'string' ? body.itemName.trim() : '';
  const locationFound =
    typeof body.locationFound === 'string' ? body.locationFound.trim() : '';
  const contactEmail =
    typeof body.contactEmail === 'string' ? body.contactEmail.trim() : '';
  const postType =
    typeof body.postType === 'string' && POST_TYPES.includes(body.postType.trim())
      ? body.postType.trim()
      : 'Found';
  const category =
    typeof body.category === 'string' && ITEM_CATEGORIES.includes(body.category.trim())
      ? body.category.trim()
      : 'Other';
  const description =
    typeof body.description === 'string' ? body.description.trim() : '';

  const errors = {};
  if (!itemName) {
    errors.itemName = 'Item Name is required.';
  } else if (itemName.length > 120) {
    errors.itemName = 'Item Name must be 120 characters or fewer.';
  }

  if (!locationFound) {
    errors.locationFound = 'Location is required.';
  } else if (locationFound.length > 160) {
    errors.locationFound = 'Location must be 160 characters or fewer.';
  }

  if (!contactEmail) {
    errors.contactEmail = 'Contact Email is required.';
  } else if (!EMAIL_REGEX.test(contactEmail)) {
    errors.contactEmail = 'Please enter a valid email address.';
  }

  if (description.length > 500) {
    errors.description = 'Description must be 500 characters or fewer.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      itemName,
      locationFound,
      contactEmail,
      postType,
      category,
      description,
    },
  };
}

function escapeCsvCell(value) {
  const text = value == null ? '' : String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function createItemsRouter({
  itemRepository,
  requireConfigured,
  authService,
  mailer,
  realtimeHub,
}) {
  const router = express.Router();

  const handleListOrSearch = async (req, res, next) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const rawStatus =
        typeof req.query.status === 'string' ? req.query.status.trim() : 'Lost';
      const status =
        rawStatus === 'All' ? 'All' : rawStatus === 'Claimed' ? 'Claimed' : 'Lost';
      const category =
        typeof req.query.category === 'string' ? req.query.category.trim() : 'All';
      const postType =
        typeof req.query.postType === 'string' ? req.query.postType.trim() : 'All';
      const dateRange =
        typeof req.query.dateRange === 'string' ? req.query.dateRange.trim() : 'all';
      const includeFlagged =
        req.query.includeFlagged === 'true' &&
        Boolean(authService && (await authService.isModeratorRequest(req)));

      const filters = { category, postType, dateRange, includeFlagged };

      const items =
        typeof itemRepository.listByStatus === 'function'
          ? await itemRepository.listByStatus(status, q, filters)
          : await itemRepository.listLostItems(q, filters);

      res.json({ items, query: q.trim(), status });
    } catch (error) {
      next(error);
    }
  };

  router.get('/items', requireConfigured, handleListOrSearch);
  router.get('/items/search', requireConfigured, handleListOrSearch);

  router.get('/items/analytics', requireConfigured, async (_req, res, next) => {
    try {
      const analytics = await itemRepository.getAnalytics();
      res.json(analytics);
    } catch (error) {
      next(error);
    }
  });

  router.get('/items/export.csv', requireConfigured, async (req, res, next) => {
    try {
      if (authService && !(await authService.isModeratorRequest(req))) {
        return res.status(403).json({ error: 'Manager access required for CSV export.' });
      }
      const items = await itemRepository.listAllItems({ includeFlagged: true });
      const header = [
        'ID',
        'Post Type',
        'Item Name',
        'Category',
        'Location',
        'Status',
        'Moderation',
        'Contact Email',
        'Claimed By',
        'Claimer Email',
        'Claimed At',
        'Created At',
      ];
      const rows = items.map((item) =>
        [
          item.id,
          item.postType,
          item.itemName,
          item.category,
          item.locationFound,
          item.status,
          item.moderationStatus,
          item.contactEmail,
          item.claimedBy || '',
          item.claimerEmail || '',
          item.claimedAt || '',
          item.createdAt,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      const csv = [header.join(','), ...rows].join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="lost-and-found-export.csv"'
      );
      return res.send(csv);
    } catch (error) {
      return next(error);
    }
  });

  router.post(
    '/items',
    requireConfigured,
    upload.single('image'),
    async (req, res, next) => {
      try {
        const validation = validateCreatePayload(req.body);
        if (!validation.isValid) {
          return res.status(400).json({
            error: 'Validation failed.',
            details: validation.errors,
          });
        }

        const sessionToken = req.headers['x-appwrite-session'];
        const currentUser = authService
          ? await authService.getUserFromSession(sessionToken)
          : null;

        const item = await itemRepository.createItem({
          ...validation.data,
          postedByUserId: currentUser?.id || null,
          postedByName: currentUser?.name || null,
          imageFile: req.file || null,
        });

        // Match keyword alert subscriptions in the background
        if (typeof itemRepository.listAlerts === 'function') {
          const alerts = await itemRepository.listAlerts().catch(() => []);
          const haystack =
            `${item.itemName} ${item.locationFound} ${item.description} ${item.category}`.toLowerCase();

          const matches = alerts.filter(
            (alert) =>
              alert.active && haystack.includes(alert.keyword.trim().toLowerCase())
          );

          await Promise.all(
            matches.map(async (alert) => {
              const message = `Alert match for "${alert.keyword}": ${item.postType} "${item.itemName}" at ${item.locationFound}.`;
              await mailer
                ?.sendEmail({
                  to: alert.email,
                  subject: `Lost & Found Alert: ${item.itemName}`,
                  text: message,
                })
                .catch(() => {});
              await itemRepository
                .logActivity?.({
                  eventType: 'alert_match',
                  itemId: item.id,
                  itemName: item.itemName,
                  recipientEmail: alert.email,
                  message,
                })
                .catch(() => {});
            })
          );
        }

        realtimeHub?.broadcast('item_created', { item });
        return res.status(201).json({ item });
      } catch (error) {
        return next(error);
      }
    }
  );

  router.patch('/items/:id/claim', requireConfigured, async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!id || !id.trim()) {
        return res.status(400).json({ error: 'Item ID is required.' });
      }

      const claimedBy =
        typeof req.body?.claimedBy === 'string' ? req.body.claimedBy.trim() : '';
      const claimerEmail =
        typeof req.body?.claimerEmail === 'string' ? req.body.claimerEmail.trim() : '';
      const claimNote =
        typeof req.body?.claimNote === 'string' ? req.body.claimNote.trim() : '';

      if (claimerEmail && !EMAIL_REGEX.test(claimerEmail)) {
        return res.status(400).json({ error: 'Please enter a valid claimer email.' });
      }

      const result = await itemRepository.claimItem(id.trim(), {
        claimedBy,
        claimerEmail,
        claimNote,
      });

      if (!result.alreadyClaimed) {
        const who = claimedBy ? ` by ${claimedBy}` : '';
        const message = `"${result.item.itemName}" was marked as Claimed${who}.`;
        await mailer
          ?.sendEmail({
            to: result.item.contactEmail,
            subject: `Item Claimed: ${result.item.itemName}`,
            text: `${message}${claimNote ? `\nNote: ${claimNote}` : ''}`,
          })
          .catch(() => {});
        await itemRepository
          .logActivity?.({
            eventType: 'claim_notice',
            itemId: result.item.id,
            itemName: result.item.itemName,
            recipientEmail: result.item.contactEmail,
            senderEmail: claimerEmail || null,
            message,
          })
          .catch(() => {});
        realtimeHub?.broadcast('item_claimed', { item: result.item });
      }

      return res.json(result);
    } catch (error) {
      return next(error);
    }
  });

  router.patch('/items/:id/unclaim', requireConfigured, async (req, res, next) => {
    try {
      const { id } = req.params;
      const item = await itemRepository.unclaimItem(id.trim());
      await itemRepository
        .logActivity?.({
          eventType: 'moderation',
          itemId: item.id,
          itemName: item.itemName,
          message: `Claim undone for "${item.itemName}" — restored to Lost Board.`,
        })
        .catch(() => {});
      realtimeHub?.broadcast('item_unclaimed', { item });
      return res.json({ item });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/items/:id/contact', requireConfigured, async (req, res, next) => {
    try {
      const { id } = req.params;
      const senderEmail =
        typeof req.body?.senderEmail === 'string' ? req.body.senderEmail.trim() : '';
      const messageText =
        typeof req.body?.message === 'string' ? req.body.message.trim() : '';

      if (!senderEmail || !EMAIL_REGEX.test(senderEmail)) {
        return res.status(400).json({ error: 'Please enter a valid contact email.' });
      }
      if (!messageText || messageText.length > 450) {
        return res
          .status(400)
          .json({ error: 'Please enter a message (1–450 characters).' });
      }

      const item = await itemRepository.getItemById(id.trim());
      const delivery = await mailer?.sendEmail({
        to: item.contactEmail,
        replyTo: senderEmail,
        subject: `Inquiry about "${item.itemName}"`,
        text: `From: ${senderEmail}\nItem: ${item.itemName} (${item.locationFound})\n\n${messageText}`,
      });

      await itemRepository.logActivity?.({
        eventType: 'contact',
        itemId: item.id,
        itemName: item.itemName,
        recipientEmail: item.contactEmail,
        senderEmail,
        message: `Contact inquiry sent about "${item.itemName}": ${messageText}`,
      });

      realtimeHub?.broadcast('activity_logged', { itemId: item.id });
      return res.json({
        ok: true,
        deliveredMode: delivery?.mode || 'in-app-log',
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/items/archive-stale', requireConfigured, async (req, res, next) => {
    try {
      if (authService && !(await authService.isModeratorRequest(req))) {
        return res.status(403).json({ error: 'Manager access required.' });
      }
      const days = Number(req.body?.days) || 30;
      const result = await itemRepository.archiveStaleItems(days);
      if (result.archivedCount > 0) {
        await itemRepository
          .logActivity?.({
            eventType: 'moderation',
            message: `Moderator archived ${result.archivedCount} stale notice(s) older than ${days} days.`,
          })
          .catch(() => {});
        realtimeHub?.broadcast('item_moderated', result);
      }
      return res.json(result);
    } catch (error) {
      return next(error);
    }
  });

  router.patch('/items/:id/moderation', requireConfigured, async (req, res, next) => {
    try {
      if (authService && !(await authService.isModeratorRequest(req))) {
        return res.status(403).json({ error: 'Manager access required.' });
      }
      const { id } = req.params;
      const moderationStatus =
        req.body?.moderationStatus === 'flagged' ? 'flagged' : 'approved';
      const item = await itemRepository.updateModeration(id.trim(), moderationStatus);
      await itemRepository
        .logActivity?.({
          eventType: 'moderation',
          itemId: item.id,
          itemName: item.itemName,
          message: `Moderator set "${item.itemName}" status to ${moderationStatus}.`,
        })
        .catch(() => {});
      realtimeHub?.broadcast('item_moderated', { item });
      return res.json({ item });
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/items/:id', requireConfigured, async (req, res, next) => {
    try {
      if (authService && !(await authService.isModeratorRequest(req))) {
        return res.status(403).json({ error: 'Manager access required to delete notices.' });
      }
      const { id } = req.params;
      const deleted = await itemRepository.deleteItem(id.trim());
      await itemRepository
        .logActivity?.({
          eventType: 'moderation',
          itemId: deleted.id,
          itemName: deleted.itemName,
          message: `Moderator deleted notice "${deleted.itemName}".`,
        })
        .catch(() => {});
      realtimeHub?.broadcast('item_deleted', { id: deleted.id });
      return res.json({ ok: true, id: deleted.id });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/images/:fileId', requireConfigured, async (req, res, next) => {
    try {
      const { fileId } = req.params;
      const image = await itemRepository.getImage(fileId);
      res.setHeader('Content-Type', image.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.send(image.buffer);
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

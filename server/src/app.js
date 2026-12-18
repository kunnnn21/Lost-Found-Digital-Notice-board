import cors from 'cors';
import express from 'express';
import multer from 'multer';
import { createCommunityRouter } from './routes/community.js';
import { createItemsRouter } from './routes/items.js';

export function createApp({
  itemRepository,
  authService = null,
  mailer = null,
  realtimeHub = null,
  isAppwriteConfigured = true,
  isSmtpConfigured = false,
  missingAppwriteKeys = [],
  clientOrigin = 'http://localhost:5173',
}) {
  const app = express();

  const allowedOrigins = clientOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: allowedOrigins.length ? allowedOrigins : true,
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      appwriteConfigured: isAppwriteConfigured,
      smtpConfigured: isSmtpConfigured,
      missingAppwriteKeys,
    });
  });

  const requireConfigured = (_req, res, next) => {
    if (!isAppwriteConfigured || !itemRepository) {
      return res.status(503).json({
        error: 'Appwrite is not configured yet.',
        missingAppwriteKeys,
      });
    }
    return next();
  };

  app.use(
    '/api',
    createItemsRouter({
      itemRepository,
      requireConfigured,
      authService,
      mailer,
      realtimeHub,
    })
  );

  app.use(
    '/api',
    createCommunityRouter({
      itemRepository,
      requireConfigured,
      authService,
      realtimeHub,
    })
  );

  // Centralized error handler including multer upload and Appwrite errors
  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Image must be 5 MB or smaller.'
          : err.message;
      return res.status(400).json({ error: message });
    }

    const status = Number(err.status || err.code) || 500;
    const safeStatus = status >= 400 && status < 600 ? status : 500;
    return res.status(safeStatus).json({
      error: err.message || 'Internal server error.',
    });
  });

  return app;
}

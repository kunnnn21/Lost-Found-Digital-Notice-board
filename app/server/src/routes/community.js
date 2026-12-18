import express from 'express';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createCommunityRouter({
  itemRepository,
  requireConfigured,
  authService,
  realtimeHub,
}) {
  const router = express.Router();

  // Server-Sent Events stream for real-time updates across tabs and Kiosk View
  router.get('/events', (req, res) => {
    if (!realtimeHub) {
      return res.status(204).end();
    }
    return realtimeHub.subscribe(req, res);
  });

  // Keyword Alert Subscriptions
  router.get('/alerts', requireConfigured, async (_req, res, next) => {
    try {
      const alerts = await itemRepository.listAlerts();
      res.json({ alerts });
    } catch (error) {
      next(error);
    }
  });

  router.post('/alerts', requireConfigured, async (req, res, next) => {
    try {
      const keyword =
        typeof req.body?.keyword === 'string' ? req.body.keyword.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';

      if (!keyword || keyword.length > 80) {
        return res
          .status(400)
          .json({ error: 'Please enter a search keyword (1–80 characters).' });
      }
      if (!email || !EMAIL_REGEX.test(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

      const alert = await itemRepository.createAlert({ keyword, email });
      await itemRepository
        .logActivity?.({
          eventType: 'alert_match',
          recipientEmail: email,
          message: `Subscribed to keyword alert for "${keyword}".`,
        })
        .catch(() => {});
      realtimeHub?.broadcast('alerts_updated', { alert });
      return res.status(201).json({ alert });
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/alerts/:id', requireConfigured, async (req, res, next) => {
    try {
      if (authService && !(await authService.isModeratorRequest(req))) {
        return res.status(403).json({ error: 'Manager access required to delete alerts.' });
      }
      await itemRepository.deleteAlert(req.params.id.trim());
      realtimeHub?.broadcast('alerts_updated', { id: req.params.id });
      return res.json({ ok: true });
    } catch (error) {
      return next(error);
    }
  });

  // Activity & Notification Log
  router.get('/activity', requireConfigured, async (_req, res, next) => {
    try {
      const logs = await itemRepository.listActivityLogs(40);
      res.json({ logs });
    } catch (error) {
      next(error);
    }
  });

  // Appwrite Account Auth (proxied cleanly using X-Appwrite-Project)
  router.post('/auth/register', async (req, res, next) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!name) return res.status(400).json({ error: 'Name is required.' });
      if (!email || !EMAIL_REGEX.test(email)) {
        return res.status(400).json({ error: 'Valid email is required.' });
      }
      if (password.length < 8) {
        return res
          .status(400)
          .json({ error: 'Password must be at least 8 characters.' });
      }

      const result = await authService.register({ email, password, name });
      return res.status(201).json(result);
    } catch (error) {
      return next(error);
    }
  });

  router.post('/auth/login', async (req, res, next) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }
      const result = await authService.login({ email, password });
      return res.json(result);
    } catch (error) {
      return next(error);
    }
  });

  router.get('/auth/me', async (req, res) => {
    const sessionToken = req.headers['x-appwrite-session'];
    const user = await authService.getUserFromSession(sessionToken);
    const isModerator = await authService.isModeratorRequest(req);
    res.json({ user, isModerator });
  });

  // Moderator / Desk Mode Unlock (only active when MODERATOR_PASSCODE is explicitly set on server)
  router.post('/moderator/unlock', (req, res) => {
    if (!authService.hasPasscodeConfigured) {
      return res.status(403).json({
        error: 'Passcode unlock is disabled. Sign in with a Manager Appwrite account instead.',
      });
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const token = authService.verifyPasscode(passcode);
    if (!token) {
      return res.status(401).json({ error: 'Invalid manager passcode.' });
    }
    return res.json({ ok: true, moderatorToken: token });
  });

  return router;
}

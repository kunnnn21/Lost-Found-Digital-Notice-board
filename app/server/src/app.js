import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { createCommunityRouter } from './routes/community.js';
import { createItemsRouter } from './routes/items.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp({
  itemRepository,
  authService = null,
  mailer = null,
  realtimeHub = null,
  isAppwriteConfigured = true,
  isSmtpConfigured = false,
  missingAppwriteKeys = [],
  clientOrigin = 'http://localhost:5173',
  serveStatic = process.env.SERVE_STATIC === 'true',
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

  // Optional single-server static frontend serving (used by Docker / single-host deploys)
  if (serveStatic) {
    const clientDistDir = path.resolve(__dirname, '../../client/dist');
    const indexHtmlPath = path.join(clientDistDir, 'index.html');
    if (fs.existsSync(indexHtmlPath)) {
      app.use(express.static(clientDistDir));
      app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
        res.sendFile(indexHtmlPath);
      });
    }
  }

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

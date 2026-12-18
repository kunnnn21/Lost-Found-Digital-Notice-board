import { createApp } from './app.js';
import { createAppwriteClients } from './config/appwrite.js';
import { loadConfig } from './config/env.js';
import { AppwriteItemRepository } from './repositories/appwriteItemRepository.js';
import { createAuthService } from './services/authService.js';
import { createMailer } from './services/mailer.js';
import { createRealtimeHub } from './services/realtimeHub.js';

const config = loadConfig();

let itemRepository = null;
if (config.isAppwriteConfigured) {
  const { databases, storage } = createAppwriteClients(config.appwrite);
  itemRepository = new AppwriteItemRepository({
    databases,
    storage,
    databaseId: config.appwrite.databaseId,
    collectionId: config.appwrite.collectionId,
    alertsCollectionId: config.appwrite.alertsCollectionId,
    logsCollectionId: config.appwrite.logsCollectionId,
    bucketId: config.appwrite.bucketId,
  });
}

const authService = createAuthService({
  endpoint: config.appwrite.endpoint,
  projectId: config.appwrite.projectId,
  moderatorPasscode: config.moderatorPasscode,
  managerTeamId: config.appwrite.managerTeamId,
});
const mailer = createMailer(config);
const realtimeHub = createRealtimeHub();

const app = createApp({
  itemRepository,
  authService,
  mailer,
  realtimeHub,
  isAppwriteConfigured: config.isAppwriteConfigured,
  isSmtpConfigured: config.isSmtpConfigured,
  missingAppwriteKeys: config.missingAppwriteKeys,
  clientOrigin: config.clientOrigin,
});

app.listen(config.port, () => {
  console.log(`Lost & Found API listening on http://localhost:${config.port}`);
  if (!config.isAppwriteConfigured) {
    console.warn(
      `[WARN] Appwrite is not fully configured. Missing/placeholder env vars: ${config.missingAppwriteKeys.join(', ')}`
    );
    console.warn('Copy server/.env.example to server/.env and fill in your Appwrite credentials.');
  }
});

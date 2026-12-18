import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const REQUIRED_APPWRITE_KEYS = [
  'APPWRITE_ENDPOINT',
  'APPWRITE_PROJECT_ID',
  'APPWRITE_API_KEY',
  'APPWRITE_DATABASE_ID',
  'APPWRITE_COLLECTION_ID',
  'APPWRITE_BUCKET_ID',
];

export function loadConfig() {
  const config = {
    port: Number(process.env.PORT) || 5000,
    clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    moderatorPasscode: (process.env.MODERATOR_PASSCODE || '').trim(),
    smtp: {
      host: process.env.SMTP_HOST || '',
      port: Number(process.env.SMTP_PORT) || 587,
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
      from: process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@lostandfound.local',
    },
    appwrite: {
      endpoint: process.env.APPWRITE_ENDPOINT || '',
      projectId: process.env.APPWRITE_PROJECT_ID || '',
      apiKey: process.env.APPWRITE_API_KEY || '',
      databaseId: process.env.APPWRITE_DATABASE_ID || '',
      collectionId: process.env.APPWRITE_COLLECTION_ID || '',
      alertsCollectionId: process.env.APPWRITE_ALERTS_COLLECTION_ID || 'alert_subscriptions',
      logsCollectionId: process.env.APPWRITE_LOGS_COLLECTION_ID || 'activity_logs',
      bucketId: process.env.APPWRITE_BUCKET_ID || '',
      managerTeamId: process.env.APPWRITE_MANAGER_TEAM_ID || 'managers',
    },
  };

  const missingKeys = REQUIRED_APPWRITE_KEYS.filter((key) => {
    const val = process.env[key];
    return !val || val.startsWith('your_');
  });

  return {
    ...config,
    missingAppwriteKeys: missingKeys,
    isAppwriteConfigured: missingKeys.length === 0,
    isSmtpConfigured: Boolean(config.smtp.host && config.smtp.user && config.smtp.pass),
  };
}

import { IndexType, Permission, Role, Teams } from 'node-appwrite';
import { createAppwriteClients } from '../src/config/appwrite.js';
import { loadConfig } from '../src/config/env.js';

async function ensureDatabase(databases, databaseId) {
  try {
    await databases.get(databaseId);
    console.log(`✓ Database "${databaseId}" already exists.`);
  } catch (err) {
    if (err.code !== 404) throw err;
    await databases.create(databaseId, 'Lost and Found DB');
    console.log(`✓ Created database "${databaseId}".`);
  }
}

async function ensureCollection(databases, databaseId, collectionId, name, managerTeamId) {
  const permissions = [
    Permission.read(Role.any()),
    Permission.create(Role.any()),
    Permission.update(Role.any()),
    Permission.delete(Role.team(managerTeamId)),
  ];

  try {
    await databases.getCollection(databaseId, collectionId);
    await databases.updateCollection(
      databaseId,
      collectionId,
      name,
      permissions,
      false,
      true
    );
    console.log(`✓ Updated collection "${collectionId}" permissions (delete: team "${managerTeamId}").`);
  } catch (err) {
    if (err.code !== 404) throw err;
    await databases.createCollection(
      databaseId,
      collectionId,
      name,
      permissions,
      false
    );
    console.log(`✓ Created collection "${collectionId}" (delete: team "${managerTeamId}").`);
  }
}

async function ensureAttribute(fn, label) {
  try {
    await fn();
    console.log(`✓ Created attribute "${label}".`);
  } catch (err) {
    if (err.code === 409) {
      console.log(`✓ Attribute "${label}" already exists.`);
      return;
    }
    throw err;
  }
}

async function waitForAttributes(databases, databaseId, collectionId, keys) {
  for (let attempt = 0; attempt < 25; attempt++) {
    const res = await databases.listAttributes(databaseId, collectionId);
    const byKey = new Map(res.attributes.map((attr) => [attr.key, attr.status]));
    const pending = keys.filter((k) => byKey.get(k) !== 'available');
    if (pending.length === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Timed out waiting for Appwrite attributes in "${collectionId}".`);
}

async function ensureIndex(databases, databaseId, collectionId, key, type, attributes) {
  try {
    await databases.createIndex(databaseId, collectionId, key, type, attributes);
    console.log(`✓ Created index "${key}".`);
  } catch (err) {
    if (err.code === 409) {
      console.log(`✓ Index "${key}" already exists.`);
      return;
    }
    throw err;
  }
}

async function ensureBucket(storage, bucketId, managerTeamId) {
  const bucketPermissions = [
    Permission.read(Role.any()),
    Permission.create(Role.any()),
    Permission.delete(Role.team(managerTeamId)),
  ];
  const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif'];

  try {
    await storage.getBucket(bucketId);
    await storage.updateBucket(
      bucketId,
      'Lost Item Images',
      bucketPermissions,
      false,
      true,
      5 * 1024 * 1024,
      allowedExtensions
    );
    console.log(`✓ Updated storage bucket "${bucketId}" permissions.`);
  } catch (err) {
    if (err.code !== 404) throw err;
    await storage.createBucket(
      bucketId,
      'Lost Item Images',
      bucketPermissions,
      false,
      true,
      5 * 1024 * 1024,
      allowedExtensions
    );
    console.log(`✓ Created storage bucket "${bucketId}".`);
  }
}

async function ensureManagerTeam(client, managerTeamId) {
  const teams = new Teams(client);
  try {
    await teams.get(managerTeamId);
    console.log(`✓ Manager team "${managerTeamId}" already exists.`);
  } catch (err) {
    if (err.code === 404) {
      await teams.create(managerTeamId, 'Managers');
      console.log(`✓ Created manager team "${managerTeamId}".`);
      return;
    }
    if (err.code === 401 || err.code === 403) {
      console.log(
        `! Note: API key lacks teams scope; create a team with ID "${managerTeamId}" in Appwrite Console (Auth -> Teams) and add your manager user.`
      );
      return;
    }
    throw err;
  }
}

async function main() {
  const config = loadConfig();
  if (!config.isAppwriteConfigured) {
    console.error(
      `Missing Appwrite env vars in server/.env: ${config.missingAppwriteKeys.join(', ')}`
    );
    process.exit(1);
  }

  const { client, databases, storage } = createAppwriteClients(config.appwrite);
  const {
    databaseId,
    collectionId,
    alertsCollectionId,
    logsCollectionId,
    bucketId,
    managerTeamId,
  } = config.appwrite;

  await ensureManagerTeam(client, managerTeamId);
  await ensureDatabase(databases, databaseId);

  // 1. Main lost_items collection
  await ensureCollection(databases, databaseId, collectionId, 'Lost Items', managerTeamId);
  await ensureAttribute(
    () => databases.createStringAttribute(databaseId, collectionId, 'itemName', 120, true),
    'lost_items.itemName'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(databaseId, collectionId, 'locationFound', 160, true),
    'lost_items.locationFound'
  );
  await ensureAttribute(
    () => databases.createEmailAttribute(databaseId, collectionId, 'contactEmail', true),
    'lost_items.contactEmail'
  );
  await ensureAttribute(
    () =>
      databases.createEnumAttribute(
        databaseId,
        collectionId,
        'status',
        ['Lost', 'Claimed'],
        true
      ),
    'lost_items.status'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(databaseId, collectionId, 'imageFileId', 64, false),
    'lost_items.imageFileId'
  );
  await ensureAttribute(
    () => databases.createStringAttribute(databaseId, collectionId, 'postType', 16, false),
    'lost_items.postType'
  );
  await ensureAttribute(
    () => databases.createStringAttribute(databaseId, collectionId, 'category', 40, false),
    'lost_items.category'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(databaseId, collectionId, 'description', 500, false),
    'lost_items.description'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(databaseId, collectionId, 'claimedBy', 120, false),
    'lost_items.claimedBy'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(databaseId, collectionId, 'claimerEmail', 160, false),
    'lost_items.claimerEmail'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(databaseId, collectionId, 'claimNote', 300, false),
    'lost_items.claimNote'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(databaseId, collectionId, 'claimedAt', 40, false),
    'lost_items.claimedAt'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(databaseId, collectionId, 'postedByUserId', 64, false),
    'lost_items.postedByUserId'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(databaseId, collectionId, 'postedByName', 120, false),
    'lost_items.postedByName'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(
        databaseId,
        collectionId,
        'moderationStatus',
        24,
        false
      ),
    'lost_items.moderationStatus'
  );

  await waitForAttributes(databases, databaseId, collectionId, [
    'itemName',
    'locationFound',
    'contactEmail',
    'status',
    'imageFileId',
    'postType',
    'category',
    'description',
    'claimedBy',
    'claimerEmail',
    'claimNote',
    'claimedAt',
    'postedByUserId',
    'postedByName',
    'moderationStatus',
  ]);

  await ensureIndex(databases, databaseId, collectionId, 'idx_status', IndexType.Key, [
    'status',
  ]);
  await ensureIndex(
    databases,
    databaseId,
    collectionId,
    'idx_itemName_fulltext',
    IndexType.Fulltext,
    ['itemName']
  );
  await ensureIndex(
    databases,
    databaseId,
    collectionId,
    'idx_locationFound_fulltext',
    IndexType.Fulltext,
    ['locationFound']
  );

  // 2. Alert subscriptions collection
  await ensureCollection(
    databases,
    databaseId,
    alertsCollectionId,
    'Alert Subscriptions',
    managerTeamId
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(
        databaseId,
        alertsCollectionId,
        'keyword',
        80,
        true
      ),
    'alert_subscriptions.keyword'
  );
  await ensureAttribute(
    () =>
      databases.createEmailAttribute(databaseId, alertsCollectionId, 'email', true),
    'alert_subscriptions.email'
  );
  await ensureAttribute(
    () =>
      databases.createBooleanAttribute(databaseId, alertsCollectionId, 'active', true),
    'alert_subscriptions.active'
  );
  await waitForAttributes(databases, databaseId, alertsCollectionId, [
    'keyword',
    'email',
    'active',
  ]);

  // 3. Activity & Notification logs collection
  await ensureCollection(
    databases,
    databaseId,
    logsCollectionId,
    'Activity Logs',
    managerTeamId
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(
        databaseId,
        logsCollectionId,
        'eventType',
        40,
        true
      ),
    'activity_logs.eventType'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(databaseId, logsCollectionId, 'itemId', 64, false),
    'activity_logs.itemId'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(
        databaseId,
        logsCollectionId,
        'itemName',
        120,
        false
      ),
    'activity_logs.itemName'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(
        databaseId,
        logsCollectionId,
        'recipientEmail',
        160,
        false
      ),
    'activity_logs.recipientEmail'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(
        databaseId,
        logsCollectionId,
        'senderEmail',
        160,
        false
      ),
    'activity_logs.senderEmail'
  );
  await ensureAttribute(
    () =>
      databases.createStringAttribute(
        databaseId,
        logsCollectionId,
        'message',
        500,
        true
      ),
    'activity_logs.message'
  );
  await waitForAttributes(databases, databaseId, logsCollectionId, [
    'eventType',
    'itemId',
    'itemName',
    'recipientEmail',
    'senderEmail',
    'message',
  ]);

  await ensureBucket(storage, bucketId, managerTeamId);
  console.log('\nAppwrite extended setup complete!');
}

main().catch((err) => {
  console.error('Appwrite setup failed:', err);
  process.exit(1);
});

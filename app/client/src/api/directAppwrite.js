import {
  Account,
  AppwriteException,
  Client,
  Databases,
  ID,
  Query,
  Storage,
  Teams,
} from 'appwrite';

const ENDPOINT = (
  import.meta.env.VITE_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1'
)
  .trim()
  .replace(/\/+$/, '');
const PROJECT_ID = (import.meta.env.VITE_APPWRITE_PROJECT_ID || '').trim();
const DATABASE_ID = (import.meta.env.VITE_APPWRITE_DATABASE_ID || 'lost_and_found_db').trim();
const COLLECTION_ID = (import.meta.env.VITE_APPWRITE_COLLECTION_ID || 'lost_items').trim();
const ALERTS_COLLECTION_ID = (
  import.meta.env.VITE_APPWRITE_ALERTS_COLLECTION_ID || 'alert_subscriptions'
).trim();
const LOGS_COLLECTION_ID = (
  import.meta.env.VITE_APPWRITE_LOGS_COLLECTION_ID || 'activity_logs'
).trim();
const BUCKET_ID = (import.meta.env.VITE_APPWRITE_BUCKET_ID || 'lost_item_images').trim();
const MANAGER_TEAM_ID = (import.meta.env.VITE_APPWRITE_MANAGER_TEAM_ID || 'managers').trim();

export const ITEM_CATEGORIES = [
  'Keys',
  'Electronics',
  'IDs & Wallets',
  'Bottles & Gear',
  'Bags & Clothing',
  'Other',
];

export const isDirectAppwriteEnabled = Boolean(PROJECT_ID);

let clientsCache = null;
function getClients() {
  if (!clientsCache) {
    const client = new Client().setEndpoint(ENDPOINT).setProject(PROJECT_ID);
    clientsCache = {
      client,
      databases: new Databases(client),
      storage: new Storage(client),
      account: new Account(client),
      teams: new Teams(client),
    };
  }
  return clientsCache;
}

async function checkIsManager() {
  const { teams } = getClients();
  try {
    const res = await teams.list();
    return Array.isArray(res.teams)
      ? res.teams.some((team) => team.$id === MANAGER_TEAM_ID)
      : false;
  } catch {
    return false;
  }
}

async function assertManagerRole() {
  const ok = await checkIsManager();
  if (!ok) {
    const err = new Error(
      `Manager access required. Sign in with an account in the "${MANAGER_TEAM_ID}" Appwrite team.`
    );
    err.status = 403;
    throw err;
  }
}

function maskEmail(email = '') {
  const [local, domain] = String(email).split('@');
  if (!local || !domain) return 'Protected';
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

function mapDocumentToItem(doc) {
  const { storage } = getClients();
  let imageUrl = null;
  if (doc.imageFileId) {
    try {
      imageUrl = String(storage.getFileView(BUCKET_ID, doc.imageFileId));
    } catch {
      imageUrl = null;
    }
  }
  return {
    id: doc.$id,
    itemName: doc.itemName,
    locationFound: doc.locationFound,
    contactEmail: doc.contactEmail,
    contactEmailMasked: maskEmail(doc.contactEmail),
    status: doc.status,
    postType: doc.postType || 'Found',
    category: doc.category || 'Other',
    description: doc.description || '',
    claimedBy: doc.claimedBy || null,
    claimerEmail: doc.claimerEmail || null,
    claimNote: doc.claimNote || null,
    claimedAt: doc.claimedAt || null,
    postedByUserId: doc.postedByUserId || null,
    postedByName: doc.postedByName || null,
    moderationStatus: doc.moderationStatus || 'approved',
    imageFileId: doc.imageFileId || null,
    imageUrl,
    createdAt: doc.$createdAt,
  };
}

function isIndexOrQueryError(error) {
  if (!(error instanceof AppwriteException)) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === 400 &&
    (msg.includes('index') || msg.includes('query') || msg.includes('fulltext'))
  );
}

function filterItems(items, filters = {}) {
  const {
    category = 'All',
    postType = 'All',
    dateRange = 'all',
    includeFlagged = false,
  } = filters;

  const now = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;

  return items.filter((item) => {
    if (!includeFlagged && item.moderationStatus === 'flagged') return false;
    if (category && category !== 'All' && item.category !== category) return false;
    if (postType && postType !== 'All' && item.postType !== postType) return false;
    if (dateRange === 'today') {
      const ms = new Date(item.createdAt).getTime();
      if (Number.isNaN(ms) || ms < startOfToday.getTime()) return false;
    } else if (dateRange === 'week') {
      const ms = new Date(item.createdAt).getTime();
      if (Number.isNaN(ms) || ms < weekAgo) return false;
    }
    return true;
  });
}

function escapeCsvCell(value) {
  const text = value == null ? '' : String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

async function logActivity({
  eventType,
  itemId = null,
  itemName = null,
  recipientEmail = null,
  senderEmail = null,
  message,
}) {
  const { databases } = getClients();
  try {
    await databases.createDocument(DATABASE_ID, LOGS_COLLECTION_ID, ID.unique(), {
      eventType,
      message: String(message).slice(0, 500),
      ...(itemId ? { itemId } : {}),
      ...(itemName ? { itemName: String(itemName).slice(0, 120) } : {}),
      ...(recipientEmail ? { recipientEmail } : {}),
      ...(senderEmail ? { senderEmail } : {}),
    });
  } catch {
    // Non-fatal if activity collection isn't available
  }
}

export const directAppwriteApi = {
  async fetchHealth() {
    return {
      ok: true,
      appwriteConfigured: Boolean(PROJECT_ID),
      smtpConfigured: false,
      directAppwriteMode: true,
      missingAppwriteKeys: PROJECT_ID ? [] : ['VITE_APPWRITE_PROJECT_ID'],
    };
  },

  async fetchItems({
    query = '',
    status = 'Lost',
    category = 'All',
    postType = 'All',
    dateRange = 'all',
    includeFlagged = false,
  } = {}) {
    const { databases } = getClients();
    const validStatus =
      status === 'All' ? 'All' : status === 'Claimed' ? 'Claimed' : 'Lost';
    const trimmed = query.trim();
    const baseQueries = [
      ...(validStatus === 'All' ? [] : [Query.equal('status', validStatus)]),
      Query.orderDesc('$createdAt'),
      Query.limit(100),
    ];

    const filters = { category, postType, dateRange, includeFlagged };

    if (!trimmed) {
      const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, baseQueries);
      return {
        items: filterItems(res.documents.map(mapDocumentToItem), filters),
        query: '',
        status: validStatus,
      };
    }

    try {
      const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
        ...baseQueries,
        Query.or([
          Query.search('itemName', trimmed),
          Query.search('locationFound', trimmed),
        ]),
      ]);
      return {
        items: filterItems(res.documents.map(mapDocumentToItem), filters),
        query: trimmed,
        status: validStatus,
      };
    } catch (error) {
      if (!isIndexOrQueryError(error)) throw error;
    }

    try {
      const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
        ...baseQueries,
        Query.or([
          Query.contains('itemName', trimmed),
          Query.contains('locationFound', trimmed),
        ]),
      ]);
      return {
        items: filterItems(res.documents.map(mapDocumentToItem), filters),
        query: trimmed,
        status: validStatus,
      };
    } catch (error) {
      if (!isIndexOrQueryError(error)) throw error;
    }

    const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, baseQueries);
    const needle = trimmed.toLowerCase();
    const matched = res.documents
      .map(mapDocumentToItem)
      .filter(
        (item) =>
          item.itemName.toLowerCase().includes(needle) ||
          item.locationFound.toLowerCase().includes(needle) ||
          item.description.toLowerCase().includes(needle)
      );
    return {
      items: filterItems(matched, filters),
      query: trimmed,
      status: validStatus,
    };
  },

  async fetchAnalytics() {
    const { databases } = getClients();
    const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
      Query.orderDesc('$createdAt'),
      Query.limit(100),
    ]);
    const allItems = filterItems(res.documents.map(mapDocumentToItem), {
      includeFlagged: false,
    });
    const lostCount = allItems.filter((i) => i.status === 'Lost').length;
    const claimedCount = allItems.filter((i) => i.status === 'Claimed').length;
    const total = lostCount + claimedCount;
    const returnRate = total > 0 ? Math.round((claimedCount / total) * 100) : 0;

    const categoryMap = new Map(ITEM_CATEGORIES.map((c) => [c, 0]));
    for (const item of allItems) {
      const cat = ITEM_CATEGORIES.includes(item.category) ? item.category : 'Other';
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);
    }

    return {
      total,
      lostCount,
      claimedCount,
      returnRate,
      foundReports: allItems.filter((i) => i.postType !== 'Lost').length,
      lostReports: allItems.filter((i) => i.postType === 'Lost').length,
      categories: [...categoryMap.entries()].map(([name, count]) => ({ name, count })),
    };
  },

  async reportLostItem({
    itemName,
    locationFound,
    contactEmail,
    postType = 'Found',
    category = 'Other',
    description = '',
    imageFile,
  }) {
    const trimmedName = (itemName || '').trim();
    const trimmedLocation = (locationFound || '').trim();
    const trimmedEmail = (contactEmail || '').trim();
    const trimmedDesc = (description || '').trim();

    const details = {};
    if (!trimmedName) details.itemName = 'Item Name is required.';
    if (!trimmedLocation) details.locationFound = 'Location is required.';
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      details.contactEmail = 'Please enter a valid email address.';
    }
    if (Object.keys(details).length > 0) {
      const err = new Error('Validation failed.');
      err.details = details;
      throw err;
    }

    const { databases, storage, account } = getClients();
    const currentUser = await account.get().catch(() => null);

    let imageFileId = null;
    if (imageFile) {
      const uploaded = await storage.createFile(BUCKET_ID, ID.unique(), imageFile);
      imageFileId = uploaded.$id;
    }

    try {
      const doc = await databases.createDocument(DATABASE_ID, COLLECTION_ID, ID.unique(), {
        itemName: trimmedName,
        locationFound: trimmedLocation,
        contactEmail: trimmedEmail,
        status: 'Lost',
        postType: postType === 'Lost' ? 'Lost' : 'Found',
        category: ITEM_CATEGORIES.includes(category) ? category : 'Other',
        moderationStatus: 'approved',
        ...(trimmedDesc ? { description: trimmedDesc } : {}),
        ...(currentUser?.$id ? { postedByUserId: currentUser.$id } : {}),
        ...(currentUser?.name ? { postedByName: currentUser.name } : {}),
        ...(imageFileId ? { imageFileId } : {}),
      });
      const item = mapDocumentToItem(doc);

      const { alerts } = await this.fetchAlerts().catch(() => ({ alerts: [] }));
      const haystack =
        `${item.itemName} ${item.locationFound} ${item.description} ${item.category}`.toLowerCase();
      await Promise.all(
        alerts
          .filter((a) => a.active && haystack.includes(a.keyword.trim().toLowerCase()))
          .map((a) =>
            logActivity({
              eventType: 'alert_match',
              itemId: item.id,
              itemName: item.itemName,
              recipientEmail: a.email,
              message: `Alert match for "${a.keyword}": ${item.postType} "${item.itemName}" at ${item.locationFound}.`,
            })
          )
      );

      return { item };
    } catch (error) {
      if (imageFileId) {
        await storage.deleteFile(BUCKET_ID, imageFileId).catch(() => {});
      }
      throw error;
    }
  },

  async claimLostItem(itemId, { claimedBy = '', claimerEmail = '', claimNote = '' } = {}) {
    const { databases } = getClients();
    const existing = await databases.getDocument(DATABASE_ID, COLLECTION_ID, itemId);
    if (existing.status === 'Claimed') {
      return { alreadyClaimed: true, item: mapDocumentToItem(existing) };
    }
    const updated = await databases.updateDocument(DATABASE_ID, COLLECTION_ID, itemId, {
      status: 'Claimed',
      claimedAt: new Date().toISOString(),
      ...(claimedBy ? { claimedBy } : {}),
      ...(claimerEmail ? { claimerEmail } : {}),
      ...(claimNote ? { claimNote } : {}),
    });
    const item = mapDocumentToItem(updated);
    const who = claimedBy ? ` by ${claimedBy}` : '';
    await logActivity({
      eventType: 'claim_notice',
      itemId: item.id,
      itemName: item.itemName,
      recipientEmail: item.contactEmail,
      senderEmail: claimerEmail || null,
      message: `"${item.itemName}" was marked as Claimed${who}.`,
    });
    return { alreadyClaimed: false, item };
  },

  async unclaimLostItem(itemId) {
    const { databases } = getClients();
    const updated = await databases.updateDocument(DATABASE_ID, COLLECTION_ID, itemId, {
      status: 'Lost',
      claimedBy: null,
      claimerEmail: null,
      claimNote: null,
      claimedAt: null,
    });
    const item = mapDocumentToItem(updated);
    await logActivity({
      eventType: 'moderation',
      itemId: item.id,
      itemName: item.itemName,
      message: `Claim undone for "${item.itemName}" — restored to Lost Board.`,
    });
    return { item };
  },

  async contactItemPoster(itemId, { senderEmail, message }) {
    const cleanEmail = (senderEmail || '').trim();
    const cleanMsg = (message || '').trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid contact email.');
    }
    if (!cleanMsg || cleanMsg.length > 450) {
      throw new Error('Please enter a message (1–450 characters).');
    }
    const { databases } = getClients();
    const doc = await databases.getDocument(DATABASE_ID, COLLECTION_ID, itemId);
    const item = mapDocumentToItem(doc);
    await logActivity({
      eventType: 'contact',
      itemId: item.id,
      itemName: item.itemName,
      recipientEmail: item.contactEmail,
      senderEmail: cleanEmail,
      message: `Contact inquiry sent about "${item.itemName}": ${cleanMsg}`,
    });
    return { ok: true, deliveredMode: 'in-app-log' };
  },

  async moderateItem(itemId, moderationStatus) {
    await assertManagerRole();
    const { databases } = getClients();
    const updated = await databases.updateDocument(DATABASE_ID, COLLECTION_ID, itemId, {
      moderationStatus: moderationStatus === 'flagged' ? 'flagged' : 'approved',
    });
    const item = mapDocumentToItem(updated);
    await logActivity({
      eventType: 'moderation',
      itemId: item.id,
      itemName: item.itemName,
      message: `Moderator set "${item.itemName}" status to ${item.moderationStatus}.`,
    });
    return { item };
  },

  async archiveStaleItems(days = 30) {
    await assertManagerRole();
    const { databases } = getClients();
    const cutoffMs = Date.now() - Math.max(1, Number(days) || 30) * 24 * 60 * 60 * 1000;
    const { items } = await this.fetchItems({ status: 'Lost', includeFlagged: false });
    const stale = items.filter((i) => {
      const ms = new Date(i.createdAt).getTime();
      return !Number.isNaN(ms) && ms < cutoffMs;
    });
    await Promise.all(
      stale.map((item) =>
        databases.updateDocument(DATABASE_ID, COLLECTION_ID, item.id, {
          moderationStatus: 'flagged',
        })
      )
    );
    if (stale.length > 0) {
      await logActivity({
        eventType: 'moderation',
        message: `Moderator archived ${stale.length} stale notice(s) older than ${days} days.`,
      });
    }
    return { archivedCount: stale.length };
  },

  async deleteItem(itemId) {
    await assertManagerRole();
    const { databases, storage } = getClients();
    const existing = await databases.getDocument(DATABASE_ID, COLLECTION_ID, itemId);
    await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, itemId);
    if (existing.imageFileId) {
      await storage.deleteFile(BUCKET_ID, existing.imageFileId).catch(() => {});
    }
    await logActivity({
      eventType: 'moderation',
      itemId,
      itemName: existing.itemName,
      message: `Moderator deleted notice "${existing.itemName}".`,
    });
    return { ok: true, id: itemId };
  },

  async downloadItemsCsv() {
    await assertManagerRole();
    const { databases } = getClients();
    const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [
      Query.orderDesc('$createdAt'),
      Query.limit(100),
    ]);
    const items = res.documents.map(mapDocumentToItem);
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
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lost-and-found-export.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return { ok: true };
  },

  async fetchAlerts() {
    const { databases } = getClients();
    try {
      const res = await databases.listDocuments(DATABASE_ID, ALERTS_COLLECTION_ID, [
        Query.orderDesc('$createdAt'),
        Query.limit(100),
      ]);
      return {
        alerts: res.documents.map((doc) => ({
          id: doc.$id,
          keyword: doc.keyword,
          email: doc.email,
          emailMasked: maskEmail(doc.email),
          active: doc.active,
          createdAt: doc.$createdAt,
        })),
      };
    } catch (err) {
      if (err instanceof AppwriteException && err.code === 404) return { alerts: [] };
      throw err;
    }
  },

  async createAlert({ keyword, email }) {
    const cleanKey = (keyword || '').trim();
    const cleanEmail = (email || '').trim();
    if (!cleanKey) throw new Error('Please enter a search keyword.');
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    const { databases } = getClients();
    const doc = await databases.createDocument(
      DATABASE_ID,
      ALERTS_COLLECTION_ID,
      ID.unique(),
      { keyword: cleanKey, email: cleanEmail, active: true }
    );
    await logActivity({
      eventType: 'alert_match',
      recipientEmail: cleanEmail,
      message: `Subscribed to keyword alert for "${cleanKey}".`,
    });
    return {
      alert: {
        id: doc.$id,
        keyword: doc.keyword,
        email: doc.email,
        emailMasked: maskEmail(doc.email),
        active: doc.active,
        createdAt: doc.$createdAt,
      },
    };
  },

  async deleteAlert(alertId) {
    await assertManagerRole();
    const { databases } = getClients();
    await databases.deleteDocument(DATABASE_ID, ALERTS_COLLECTION_ID, alertId);
    return { ok: true };
  },

  async fetchActivityLogs() {
    const { databases } = getClients();
    try {
      const res = await databases.listDocuments(DATABASE_ID, LOGS_COLLECTION_ID, [
        Query.orderDesc('$createdAt'),
        Query.limit(40),
      ]);
      return {
        logs: res.documents.map((doc) => ({
          id: doc.$id,
          eventType: doc.eventType,
          itemId: doc.itemId || null,
          itemName: doc.itemName || null,
          recipientEmailMasked: doc.recipientEmail ? maskEmail(doc.recipientEmail) : null,
          senderEmailMasked: doc.senderEmail ? maskEmail(doc.senderEmail) : null,
          message: doc.message,
          createdAt: doc.$createdAt,
        })),
      };
    } catch (err) {
      if (err instanceof AppwriteException && err.code === 404) return { logs: [] };
      throw err;
    }
  },

  async registerUser({ name, email, password }) {
    const { account } = getClients();
    const user = await account.create(ID.unique(), email, password, name);
    await account.createEmailPasswordSession(email, password);
    return {
      user: { id: user.$id, email: user.email, name: user.name },
      sessionToken: 'appwrite-browser-session',
      isModerator: false,
    };
  },

  async loginUser({ email, password }) {
    const { account } = getClients();
    await account.createEmailPasswordSession(email, password);
    const [user, isModerator] = await Promise.all([account.get(), checkIsManager()]);
    return {
      user: { id: user.$id, email: user.email, name: user.name },
      sessionToken: 'appwrite-browser-session',
      isModerator,
    };
  },

  async logoutUser() {
    const { account } = getClients();
    await account.deleteSession('current').catch(() => {});
  },

  async fetchCurrentUser() {
    const { account } = getClients();
    const user = await account
      .get()
      .then((u) => ({ id: u.$id, email: u.email, name: u.name }))
      .catch(() => null);
    const isModerator = user ? await checkIsManager() : false;
    return {
      user,
      isModerator,
    };
  },

  async unlockModerator() {
    throw new Error(
      `Passcode unlock is disabled. Sign in with an Appwrite account in the "${MANAGER_TEAM_ID}" team.`
    );
  },

  subscribeToUpdates(onUpdate) {
    const { client } = getClients();
    const channels = [
      `databases.${DATABASE_ID}.collections.${COLLECTION_ID}.documents`,
      `databases.${DATABASE_ID}.collections.${ALERTS_COLLECTION_ID}.documents`,
      `databases.${DATABASE_ID}.collections.${LOGS_COLLECTION_ID}.documents`,
    ];
    return client.subscribe(channels, () => onUpdate());
  },
};

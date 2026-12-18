import { AppwriteException, ID, Query } from 'node-appwrite';
import { InputFile } from 'node-appwrite/file';

export const ITEM_CATEGORIES = [
  'Keys',
  'Electronics',
  'IDs & Wallets',
  'Bottles & Gear',
  'Bags & Clothing',
  'Other',
];

export const POST_TYPES = ['Found', 'Lost'];

export function maskEmail(email = '') {
  const [local, domain] = String(email).split('@');
  if (!local || !domain) return 'Protected';
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

function mapDocumentToItem(doc) {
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
    imageUrl: doc.imageFileId ? `/api/images/${encodeURIComponent(doc.imageFileId)}` : null,
    createdAt: doc.$createdAt,
  };
}

function isIndexOrQueryError(error) {
  if (!(error instanceof AppwriteException)) {
    return false;
  }
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === 400 &&
    (msg.includes('index') || msg.includes('query') || msg.includes('fulltext'))
  );
}

function filterItemsInMemory(items, filters = {}) {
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
    if (!includeFlagged && item.moderationStatus === 'flagged') {
      return false;
    }
    if (category && category !== 'All' && item.category !== category) {
      return false;
    }
    if (postType && postType !== 'All' && item.postType !== postType) {
      return false;
    }
    if (dateRange === 'today') {
      const createdMs = new Date(item.createdAt).getTime();
      if (Number.isNaN(createdMs) || createdMs < startOfToday.getTime()) return false;
    } else if (dateRange === 'week') {
      const createdMs = new Date(item.createdAt).getTime();
      if (Number.isNaN(createdMs) || createdMs < weekAgo) return false;
    }
    return true;
  });
}

export class AppwriteItemRepository {
  constructor({
    databases,
    storage,
    databaseId,
    collectionId,
    alertsCollectionId = 'alert_subscriptions',
    logsCollectionId = 'activity_logs',
    bucketId,
  }) {
    this.databases = databases;
    this.storage = storage;
    this.databaseId = databaseId;
    this.collectionId = collectionId;
    this.alertsCollectionId = alertsCollectionId;
    this.logsCollectionId = logsCollectionId;
    this.bucketId = bucketId;
  }

  async listLostItems(searchTerm = '', filters = {}) {
    return this.listByStatus('Lost', searchTerm, filters);
  }

  async listClaimedItems(searchTerm = '', filters = {}) {
    return this.listByStatus('Claimed', searchTerm, filters);
  }

  async listByStatus(status = 'Lost', searchTerm = '', filters = {}) {
    const validStatus =
      status === 'All' ? 'All' : status === 'Claimed' ? 'Claimed' : 'Lost';
    const trimmed = searchTerm.trim();
    const baseQueries = [
      ...(validStatus === 'All' ? [] : [Query.equal('status', validStatus)]),
      Query.orderDesc('$createdAt'),
      Query.limit(100),
    ];

    let mapped;
    if (!trimmed) {
      const response = await this.databases.listDocuments(
        this.databaseId,
        this.collectionId,
        baseQueries
      );
      mapped = response.documents.map(mapDocumentToItem);
      return filterItemsInMemory(mapped, filters);
    }

    // Try Appwrite fulltext search first; fall back to Query.contains or server filter.
    try {
      const response = await this.databases.listDocuments(
        this.databaseId,
        this.collectionId,
        [
          ...baseQueries,
          Query.or([
            Query.search('itemName', trimmed),
            Query.search('locationFound', trimmed),
          ]),
        ]
      );
      mapped = response.documents.map(mapDocumentToItem);
      return filterItemsInMemory(mapped, filters);
    } catch (error) {
      if (!isIndexOrQueryError(error)) {
        throw error;
      }
    }

    try {
      const response = await this.databases.listDocuments(
        this.databaseId,
        this.collectionId,
        [
          ...baseQueries,
          Query.or([
            Query.contains('itemName', trimmed),
            Query.contains('locationFound', trimmed),
          ]),
        ]
      );
      mapped = response.documents.map(mapDocumentToItem);
      return filterItemsInMemory(mapped, filters);
    } catch (error) {
      if (!isIndexOrQueryError(error)) {
        throw error;
      }
    }

    const response = await this.databases.listDocuments(
      this.databaseId,
      this.collectionId,
      baseQueries
    );
    const needle = trimmed.toLowerCase();
    mapped = response.documents
      .map(mapDocumentToItem)
      .filter(
        (item) =>
          item.itemName.toLowerCase().includes(needle) ||
          item.locationFound.toLowerCase().includes(needle) ||
          item.description.toLowerCase().includes(needle)
      );
    return filterItemsInMemory(mapped, filters);
  }

  async listAllItems({ includeFlagged = true } = {}) {
    const response = await this.databases.listDocuments(
      this.databaseId,
      this.collectionId,
      [Query.orderDesc('$createdAt'), Query.limit(100)]
    );
    return filterItemsInMemory(response.documents.map(mapDocumentToItem), {
      includeFlagged,
    });
  }

  async getItemById(itemId) {
    const doc = await this.databases.getDocument(
      this.databaseId,
      this.collectionId,
      itemId
    );
    return mapDocumentToItem(doc);
  }

  async createItem({
    itemName,
    locationFound,
    contactEmail,
    postType = 'Found',
    category = 'Other',
    description = '',
    postedByUserId = null,
    postedByName = null,
    imageFile,
  }) {
    let imageFileId = null;

    if (imageFile) {
      const inputFile = InputFile.fromBuffer(imageFile.buffer, imageFile.originalname);
      const uploaded = await this.storage.createFile(
        this.bucketId,
        ID.unique(),
        inputFile
      );
      imageFileId = uploaded.$id;
    }

    const payload = {
      itemName,
      locationFound,
      contactEmail,
      status: 'Lost',
      postType: POST_TYPES.includes(postType) ? postType : 'Found',
      category: ITEM_CATEGORIES.includes(category) ? category : 'Other',
      moderationStatus: 'approved',
      ...(description ? { description } : {}),
      ...(postedByUserId ? { postedByUserId } : {}),
      ...(postedByName ? { postedByName } : {}),
      ...(imageFileId ? { imageFileId } : {}),
    };

    try {
      const doc = await this.databases.createDocument(
        this.databaseId,
        this.collectionId,
        ID.unique(),
        payload
      );
      return mapDocumentToItem(doc);
    } catch (error) {
      if (imageFileId) {
        await this.storage.deleteFile(this.bucketId, imageFileId).catch(() => {});
      }
      throw error;
    }
  }

  async claimItem(itemId, { claimedBy = '', claimerEmail = '', claimNote = '' } = {}) {
    const existing = await this.databases.getDocument(
      this.databaseId,
      this.collectionId,
      itemId
    );

    if (existing.status === 'Claimed') {
      return { alreadyClaimed: true, item: mapDocumentToItem(existing) };
    }

    const updateData = {
      status: 'Claimed',
      claimedAt: new Date().toISOString(),
      ...(claimedBy ? { claimedBy } : {}),
      ...(claimerEmail ? { claimerEmail } : {}),
      ...(claimNote ? { claimNote } : {}),
    };

    const updated = await this.databases.updateDocument(
      this.databaseId,
      this.collectionId,
      itemId,
      updateData
    );
    return { alreadyClaimed: false, item: mapDocumentToItem(updated) };
  }

  async unclaimItem(itemId) {
    const existing = await this.databases.getDocument(
      this.databaseId,
      this.collectionId,
      itemId
    );
    if (existing.status === 'Lost') {
      return mapDocumentToItem(existing);
    }
    const updated = await this.databases.updateDocument(
      this.databaseId,
      this.collectionId,
      itemId,
      {
        status: 'Lost',
        claimedBy: null,
        claimerEmail: null,
        claimNote: null,
        claimedAt: null,
      }
    );
    return mapDocumentToItem(updated);
  }

  async updateModeration(itemId, moderationStatus) {
    const updated = await this.databases.updateDocument(
      this.databaseId,
      this.collectionId,
      itemId,
      { moderationStatus }
    );
    return mapDocumentToItem(updated);
  }

  async archiveStaleItems(days = 30) {
    const cutoffMs = Date.now() - Math.max(1, Number(days) || 30) * 24 * 60 * 60 * 1000;
    const activeLost = await this.listByStatus('Lost', '', { includeFlagged: false });
    const stale = activeLost.filter((item) => {
      const createdMs = new Date(item.createdAt).getTime();
      return !Number.isNaN(createdMs) && createdMs < cutoffMs;
    });

    await Promise.all(
      stale.map((item) => this.updateModeration(item.id, 'flagged'))
    );
    return { archivedCount: stale.length, archivedIds: stale.map((i) => i.id) };
  }

  async deleteItem(itemId) {
    const existing = await this.databases.getDocument(
      this.databaseId,
      this.collectionId,
      itemId
    );
    await this.databases.deleteDocument(this.databaseId, this.collectionId, itemId);
    if (existing.imageFileId) {
      await this.storage.deleteFile(this.bucketId, existing.imageFileId).catch(() => {});
    }
    return mapDocumentToItem(existing);
  }

  async getAnalytics() {
    const allItems = await this.listAllItems({ includeFlagged: false });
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
  }

  async listAlerts() {
    try {
      const res = await this.databases.listDocuments(
        this.databaseId,
        this.alertsCollectionId,
        [Query.orderDesc('$createdAt'), Query.limit(100)]
      );
      return res.documents.map((doc) => ({
        id: doc.$id,
        keyword: doc.keyword,
        email: doc.email,
        emailMasked: maskEmail(doc.email),
        active: doc.active,
        createdAt: doc.$createdAt,
      }));
    } catch (err) {
      if (err instanceof AppwriteException && err.code === 404) return [];
      throw err;
    }
  }

  async createAlert({ keyword, email }) {
    const doc = await this.databases.createDocument(
      this.databaseId,
      this.alertsCollectionId,
      ID.unique(),
      { keyword, email, active: true }
    );
    return {
      id: doc.$id,
      keyword: doc.keyword,
      email: doc.email,
      emailMasked: maskEmail(doc.email),
      active: doc.active,
      createdAt: doc.$createdAt,
    };
  }

  async deleteAlert(alertId) {
    await this.databases.deleteDocument(
      this.databaseId,
      this.alertsCollectionId,
      alertId
    );
  }

  async listActivityLogs(limit = 40) {
    try {
      const res = await this.databases.listDocuments(
        this.databaseId,
        this.logsCollectionId,
        [Query.orderDesc('$createdAt'), Query.limit(limit)]
      );
      return res.documents.map((doc) => ({
        id: doc.$id,
        eventType: doc.eventType,
        itemId: doc.itemId || null,
        itemName: doc.itemName || null,
        recipientEmailMasked: doc.recipientEmail ? maskEmail(doc.recipientEmail) : null,
        senderEmailMasked: doc.senderEmail ? maskEmail(doc.senderEmail) : null,
        message: doc.message,
        createdAt: doc.$createdAt,
      }));
    } catch (err) {
      if (err instanceof AppwriteException && err.code === 404) return [];
      throw err;
    }
  }

  async logActivity({
    eventType,
    itemId = null,
    itemName = null,
    recipientEmail = null,
    senderEmail = null,
    message,
  }) {
    try {
      const doc = await this.databases.createDocument(
        this.databaseId,
        this.logsCollectionId,
        ID.unique(),
        {
          eventType,
          message: String(message).slice(0, 500),
          ...(itemId ? { itemId } : {}),
          ...(itemName ? { itemName: String(itemName).slice(0, 120) } : {}),
          ...(recipientEmail ? { recipientEmail } : {}),
          ...(senderEmail ? { senderEmail } : {}),
        }
      );
      return {
        id: doc.$id,
        eventType: doc.eventType,
        itemId: doc.itemId || null,
        itemName: doc.itemName || null,
        message: doc.message,
        createdAt: doc.$createdAt,
      };
    } catch (err) {
      if (err instanceof AppwriteException && err.code === 404) return null;
      throw err;
    }
  }

  async getImage(fileId) {
    const [fileMeta, fileBytes] = await Promise.all([
      this.storage.getFile(this.bucketId, fileId),
      this.storage.getFileView(this.bucketId, fileId),
    ]);

    return {
      mimeType: fileMeta.mimeType || 'application/octet-stream',
      name: fileMeta.name,
      buffer: Buffer.from(fileBytes),
    };
  }
}

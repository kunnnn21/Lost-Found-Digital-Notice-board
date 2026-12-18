import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/services/authService.js';

function createInMemoryRepository(seed = []) {
  const store = new Map(seed.map((item) => [item.id, { ...item }]));
  const alerts = new Map();
  const logs = [];
  let seq = seed.length + 1;

  return {
    async listLostItems(searchTerm = '', filters = {}) {
      return this.listByStatus('Lost', searchTerm, filters);
    },
    async listByStatus(status = 'Lost', searchTerm = '', filters = {}) {
      const needle = searchTerm.trim().toLowerCase();
      return [...store.values()]
        .filter((item) => (status === 'All' ? true : item.status === status))
        .filter((item) =>
          filters.includeFlagged ? true : item.moderationStatus !== 'flagged'
        )
        .filter((item) =>
          filters.category && filters.category !== 'All'
            ? item.category === filters.category
            : true
        )
        .filter((item) =>
          filters.postType && filters.postType !== 'All'
            ? item.postType === filters.postType
            : true
        )
        .filter((item) => {
          if (!needle) return true;
          return (
            item.itemName.toLowerCase().includes(needle) ||
            item.locationFound.toLowerCase().includes(needle) ||
            (item.description || '').toLowerCase().includes(needle)
          );
        });
    },
    async listAllItems({ includeFlagged = true } = {}) {
      return [...store.values()].filter((i) =>
        includeFlagged ? true : i.moderationStatus !== 'flagged'
      );
    },
    async getItemById(id) {
      const item = store.get(id);
      if (!item) {
        const err = new Error('Item not found.');
        err.status = 404;
        throw err;
      }
      return item;
    },
    async createItem({
      itemName,
      locationFound,
      contactEmail,
      postType = 'Found',
      category = 'Other',
      description = '',
      imageFile,
    }) {
      const id = `item-${seq++}`;
      const imageFileId = imageFile ? `file-${id}` : null;
      const item = {
        id,
        itemName,
        locationFound,
        contactEmail,
        contactEmailMasked: 'f***@campus.edu',
        status: 'Lost',
        postType,
        category,
        description,
        moderationStatus: 'approved',
        claimedBy: null,
        claimerEmail: null,
        claimNote: null,
        claimedAt: null,
        imageFileId,
        imageUrl: imageFileId ? `/api/images/${imageFileId}` : null,
        createdAt: new Date().toISOString(),
      };
      store.set(id, item);
      return item;
    },
    async claimItem(id, { claimedBy = '', claimerEmail = '', claimNote = '' } = {}) {
      const item = store.get(id);
      if (!item) {
        const err = new Error('Item not found.');
        err.status = 404;
        throw err;
      }
      if (item.status === 'Claimed') {
        return { alreadyClaimed: true, item };
      }
      item.status = 'Claimed';
      item.claimedBy = claimedBy || null;
      item.claimerEmail = claimerEmail || null;
      item.claimNote = claimNote || null;
      item.claimedAt = new Date().toISOString();
      return { alreadyClaimed: false, item };
    },
    async unclaimItem(id) {
      const item = store.get(id);
      if (!item) {
        const err = new Error('Item not found.');
        err.status = 404;
        throw err;
      }
      item.status = 'Lost';
      item.claimedBy = null;
      item.claimerEmail = null;
      item.claimNote = null;
      item.claimedAt = null;
      return item;
    },
    async updateModeration(id, moderationStatus) {
      const item = store.get(id);
      item.moderationStatus = moderationStatus;
      return item;
    },
    async archiveStaleItems(days = 30) {
      const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
      const stale = [...store.values()].filter(
        (i) =>
          i.status === 'Lost' &&
          i.moderationStatus !== 'flagged' &&
          new Date(i.createdAt).getTime() < cutoff
      );
      for (const item of stale) {
        item.moderationStatus = 'flagged';
      }
      return { archivedCount: stale.length, archivedIds: stale.map((i) => i.id) };
    },
    async deleteItem(id) {
      const item = store.get(id);
      if (!item) {
        const err = new Error('Item not found.');
        err.status = 404;
        throw err;
      }
      store.delete(id);
      return item;
    },
    async getAnalytics() {
      const all = [...store.values()];
      const lostCount = all.filter((i) => i.status === 'Lost').length;
      const claimedCount = all.filter((i) => i.status === 'Claimed').length;
      return {
        total: all.length,
        lostCount,
        claimedCount,
        returnRate: all.length ? Math.round((claimedCount / all.length) * 100) : 0,
        categories: [],
      };
    },
    async listAlerts() {
      return [...alerts.values()];
    },
    async createAlert({ keyword, email }) {
      const alert = {
        id: `alert-${alerts.size + 1}`,
        keyword,
        email,
        emailMasked: 'u***@campus.edu',
        active: true,
        createdAt: new Date().toISOString(),
      };
      alerts.set(alert.id, alert);
      return alert;
    },
    async deleteAlert(id) {
      alerts.delete(id);
    },
    async listActivityLogs() {
      return [...logs];
    },
    async logActivity(entry) {
      const log = { id: `log-${logs.length + 1}`, ...entry, createdAt: new Date().toISOString() };
      logs.unshift(log);
      return log;
    },
    async getImage(fileId) {
      return {
        mimeType: 'image/png',
        name: `${fileId}.png`,
        buffer: Buffer.from('fake-png'),
      };
    },
  };
}

async function startTestServer(options = {}) {
  const authService =
    options.authService ||
    createAuthService({
      endpoint: 'https://cloud.appwrite.io/v1',
      projectId: 'test-project',
      moderatorPasscode: 'desk2026',
    });
  const app = createApp({ ...options, authService });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    close: () =>
      new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

test('health endpoint reports Appwrite configuration state', async () => {
  const { baseUrl, close } = await startTestServer({
    itemRepository: null,
    isAppwriteConfigured: false,
    missingAppwriteKeys: ['APPWRITE_PROJECT_ID'],
  });

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.appwriteConfigured, false);
    assert.deepEqual(health.missingAppwriteKeys, ['APPWRITE_PROJECT_ID']);

    const itemsRes = await fetch(`${baseUrl}/api/items`);
    assert.equal(itemsRes.status, 503);
  } finally {
    await close();
  }
});

test('POST /api/items validates required fields and email format', async () => {
  const repo = createInMemoryRepository();
  const { baseUrl, close } = await startTestServer({ itemRepository: repo });

  try {
    const res = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemName: '',
        locationFound: 'Library',
        contactEmail: 'not-an-email',
      }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.details.itemName);
    assert.ok(body.details.contactEmail);
  } finally {
    await close();
  }
});

test('Full workflow: alerts, report, filter, search ("Keys"), contact, claim, unclaim, analytics, and moderator export/delete', async () => {
  const repo = createInMemoryRepository([
    {
      id: 'seed-1',
      itemName: 'Blue Water Bottle',
      locationFound: 'Gymnasium',
      contactEmail: 'coach@campus.edu',
      contactEmailMasked: 'c***@campus.edu',
      status: 'Lost',
      postType: 'Found',
      category: 'Bottles & Gear',
      description: 'Steel bottle with stickers',
      moderationStatus: 'approved',
      imageFileId: null,
      imageUrl: null,
      createdAt: '2026-12-18T00:00:00.000Z',
    },
  ]);
  const { baseUrl, close } = await startTestServer({ itemRepository: repo });

  try {
    // 1. Subscribe to a keyword alert for "Keys"
    const alertRes = await fetch(`${baseUrl}/api/alerts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keyword: 'Keys', email: 'owner@campus.edu' }),
    });
    assert.equal(alertRes.status, 201);

    // 2. Report an item with category, postType, description, and optional image
    const form = new FormData();
    form.append('itemName', 'Silver Car Keys');
    form.append('locationFound', 'Student Union Desk');
    form.append('contactEmail', 'finder@campus.edu');
    form.append('postType', 'Found');
    form.append('category', 'Keys');
    form.append('description', 'Honda key fob with blue tag');
    form.append('image', new Blob(['pngdata'], { type: 'image/png' }), 'keys.png');

    const createRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      body: form,
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.item.category, 'Keys');
    assert.equal(created.item.status, 'Lost');

    // Verify alert match logged
    const activityBody = await fetch(`${baseUrl}/api/activity`).then((r) => r.json());
    assert.ok(activityBody.logs.some((l) => l.eventType === 'alert_match'));

    // 3. Category filter & Search API for "Keys"
    const catBody = await fetch(`${baseUrl}/api/items?category=Keys`).then((r) => r.json());
    assert.equal(catBody.items.length, 1);

    const searchBody = await fetch(`${baseUrl}/api/items/search?q=Keys`).then((r) => r.json());
    assert.equal(searchBody.items.length, 1);
    assert.equal(searchBody.items[0].itemName, 'Silver Car Keys');

    // 4. Contact poster relay
    const contactRes = await fetch(
      `${baseUrl}/api/items/${encodeURIComponent(created.item.id)}/contact`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderEmail: 'owner@campus.edu',
          message: 'Those are my keys, thank you!',
        }),
      }
    );
    assert.equal(contactRes.status, 200);

    // 5. Claim with claimer info -> moves to Claimed
    const claimRes = await fetch(
      `${baseUrl}/api/items/${encodeURIComponent(created.item.id)}/claim`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          claimedBy: 'Alex',
          claimerEmail: 'alex@campus.edu',
          claimNote: 'Showed matching spare key',
        }),
      }
    );
    assert.equal(claimRes.status, 200);
    const claimBody = await claimRes.json();
    assert.equal(claimBody.item.status, 'Claimed');
    assert.equal(claimBody.item.claimedBy, 'Alex');

    // Analytics check & status=All direct list check
    const allStatusBody = await fetch(`${baseUrl}/api/items?status=All`).then((r) =>
      r.json()
    );
    assert.equal(allStatusBody.items.length, 2);

    const analytics = await fetch(`${baseUrl}/api/items/analytics`).then((r) => r.json());
    assert.equal(analytics.lostCount, 1);
    assert.equal(analytics.claimedCount, 1);
    assert.equal(analytics.returnRate, 50);

    // 6. Undo claim
    const unclaimRes = await fetch(
      `${baseUrl}/api/items/${encodeURIComponent(created.item.id)}/unclaim`,
      { method: 'PATCH' }
    );
    assert.equal(unclaimRes.status, 200);
    const unclaimBody = await unclaimRes.json();
    assert.equal(unclaimBody.item.status, 'Lost');

    // 7. Moderator unlock + CSV export + archive stale + delete
    const unauthExport = await fetch(`${baseUrl}/api/items/export.csv`);
    assert.equal(unauthExport.status, 403);

    const modUnlock = await fetch(`${baseUrl}/api/moderator/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'desk2026' }),
    }).then((r) => r.json());
    assert.ok(modUnlock.moderatorToken);

    const archiveRes = await fetch(`${baseUrl}/api/items/archive-stale`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-moderator-token': modUnlock.moderatorToken,
      },
      body: JSON.stringify({ days: 30 }),
    });
    assert.equal(archiveRes.status, 200);
    const archiveBody = await archiveRes.json();
    assert.equal(typeof archiveBody.archivedCount, 'number');

    const csvRes = await fetch(`${baseUrl}/api/items/export.csv`, {
      headers: { 'x-moderator-token': modUnlock.moderatorToken },
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Silver Car Keys'));

    const delRes = await fetch(
      `${baseUrl}/api/items/${encodeURIComponent(created.item.id)}`,
      {
        method: 'DELETE',
        headers: { 'x-moderator-token': modUnlock.moderatorToken },
      }
    );
    assert.equal(delRes.status, 200);
  } finally {
    await close();
  }
});


test('serveStatic serves built frontend index.html on non-API routes when enabled', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lf-static-'));
  fs.writeFileSync(
    path.join(tempDir, 'index.html'),
    '<!doctype html><html><body><div id="root"></div></body></html>'
  );

  const repo = createInMemoryRepository();
  const { baseUrl, close } = await startTestServer({
    itemRepository: repo,
    serveStatic: true,
    staticDir: tempDir,
  });

  try {
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('<div id="root"></div>'));

    const apiRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(apiRes.status, 200);
    const health = await apiRes.json();
    assert.equal(health.ok, true);
  } finally {
    await close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});


test('manager access blocks deletes and passcode unlock when MODERATOR_PASSCODE is unset', async () => {
  const repo = createInMemoryRepository([
    {
      id: 'seed-sec-1',
      itemName: 'Test Wallet',
      locationFound: 'Hallway',
      contactEmail: 'finder@campus.edu',
      contactEmailMasked: 'f***@campus.edu',
      status: 'Lost',
      postType: 'Found',
      category: 'IDs & Wallets',
      moderationStatus: 'approved',
      createdAt: new Date().toISOString(),
    },
  ]);

  const noPasscodeAuth = createAuthService({
    endpoint: 'https://cloud.appwrite.io/v1',
    projectId: 'test-project',
    moderatorPasscode: '',
  });
  const { baseUrl, close } = await startTestServer({
    itemRepository: repo,
    authService: noPasscodeAuth,
  });

  try {
    const unlockRes = await fetch(`${baseUrl}/api/moderator/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'desk2026' }),
    });
    assert.equal(unlockRes.status, 403);

    const delItemRes = await fetch(`${baseUrl}/api/items/seed-sec-1`, {
      method: 'DELETE',
    });
    assert.equal(delItemRes.status, 403);

    const delAlertRes = await fetch(`${baseUrl}/api/alerts/alert-1`, {
      method: 'DELETE',
    });
    assert.equal(delAlertRes.status, 403);
  } finally {
    await close();
  }
});

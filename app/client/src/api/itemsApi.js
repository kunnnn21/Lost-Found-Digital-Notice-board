import {
  ITEM_CATEGORIES as DIRECT_CATEGORIES,
  directAppwriteApi,
  isDirectAppwriteEnabled,
} from './directAppwrite.js';

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');
const USE_DIRECT_APPWRITE =
  isDirectAppwriteEnabled && (!RAW_API_BASE || RAW_API_BASE.includes('appwrite.io'));
const API_BASE = USE_DIRECT_APPWRITE ? '' : RAW_API_BASE;

export const ITEM_CATEGORIES = DIRECT_CATEGORIES;
export const POST_TYPES = ['Found', 'Lost'];
export const isDirectAppwriteMode = USE_DIRECT_APPWRITE;

async function parseJsonResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.details = data.details || null;
    error.missingAppwriteKeys = data.missingAppwriteKeys || null;
    throw error;
  }
  return data;
}

function buildAuthHeaders({ sessionToken, moderatorToken } = {}) {
  const headers = {};
  if (sessionToken) headers['x-appwrite-session'] = sessionToken;
  if (moderatorToken) headers['x-moderator-token'] = moderatorToken;
  return headers;
}

export function getEventsUrl() {
  return `${API_BASE}/api/events`;
}

export function subscribeToUpdates(onUpdate) {
  if (USE_DIRECT_APPWRITE) {
    return directAppwriteApi.subscribeToUpdates(onUpdate);
  }
  const source = new EventSource(getEventsUrl());
  const events = [
    'item_created',
    'item_claimed',
    'item_unclaimed',
    'item_deleted',
    'item_moderated',
    'alerts_updated',
    'activity_logged',
  ];
  for (const evt of events) {
    source.addEventListener(evt, onUpdate);
  }
  return () => source.close();
}

export async function fetchHealth(signal) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.fetchHealth();
  const response = await fetch(`${API_BASE}/api/health`, { signal });
  return parseJsonResponse(response);
}

export async function fetchItems(options = {}) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.fetchItems(options);
  const {
    query = '',
    status = 'Lost',
    category = 'All',
    postType = 'All',
    dateRange = 'all',
    includeFlagged = false,
    moderatorToken = '',
    signal,
  } = options;
  const trimmed = query.trim();
  const params = new URLSearchParams();
  if (status && status !== 'Lost') params.set('status', status);
  if (trimmed) params.set('q', trimmed);
  if (category && category !== 'All') params.set('category', category);
  if (postType && postType !== 'All') params.set('postType', postType);
  if (dateRange && dateRange !== 'all') params.set('dateRange', dateRange);
  if (includeFlagged) params.set('includeFlagged', 'true');

  const qs = params.toString();
  const basePath = trimmed ? '/api/items/search' : '/api/items';
  const endpoint = `${API_BASE}${basePath}${qs ? `?${qs}` : ''}`;

  const response = await fetch(endpoint, {
    signal,
    headers: buildAuthHeaders({ moderatorToken }),
  });
  return parseJsonResponse(response);
}

export async function fetchLostItems(query = '', signal) {
  return fetchItems({ query, status: 'Lost', signal });
}

export async function fetchAnalytics(signal) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.fetchAnalytics();
  const response = await fetch(`${API_BASE}/api/items/analytics`, { signal });
  return parseJsonResponse(response);
}

export async function reportLostItem(payload) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.reportLostItem(payload);
  const {
    itemName,
    locationFound,
    contactEmail,
    postType = 'Found',
    category = 'Other',
    description = '',
    imageFile,
    sessionToken = '',
  } = payload;
  const formData = new FormData();
  formData.append('itemName', itemName);
  formData.append('locationFound', locationFound);
  formData.append('contactEmail', contactEmail);
  formData.append('postType', postType);
  formData.append('category', category);
  if (description) formData.append('description', description);
  if (imageFile) formData.append('image', imageFile);

  const response = await fetch(`${API_BASE}/api/items`, {
    method: 'POST',
    headers: buildAuthHeaders({ sessionToken }),
    body: formData,
  });
  return parseJsonResponse(response);
}

export async function claimLostItem(itemId, claimInfo = {}) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.claimLostItem(itemId, claimInfo);
  const { claimedBy = '', claimerEmail = '', claimNote = '' } = claimInfo;
  const response = await fetch(
    `${API_BASE}/api/items/${encodeURIComponent(itemId)}/claim`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ claimedBy, claimerEmail, claimNote }),
    }
  );
  return parseJsonResponse(response);
}

export async function unclaimLostItem(itemId) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.unclaimLostItem(itemId);
  const response = await fetch(
    `${API_BASE}/api/items/${encodeURIComponent(itemId)}/unclaim`,
    { method: 'PATCH' }
  );
  return parseJsonResponse(response);
}

export async function contactItemPoster(itemId, payload) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.contactItemPoster(itemId, payload);
  const { senderEmail, message } = payload;
  const response = await fetch(
    `${API_BASE}/api/items/${encodeURIComponent(itemId)}/contact`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderEmail, message }),
    }
  );
  return parseJsonResponse(response);
}

export async function moderateItem(
  itemId,
  moderationStatus,
  moderatorToken,
  sessionToken
) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.moderateItem(itemId, moderationStatus);
  const response = await fetch(
    `${API_BASE}/api/items/${encodeURIComponent(itemId)}/moderation`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...buildAuthHeaders({ sessionToken, moderatorToken }),
      },
      body: JSON.stringify({ moderationStatus }),
    }
  );
  return parseJsonResponse(response);
}

export async function archiveStaleItems(days = 30, moderatorToken, sessionToken) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.archiveStaleItems(days);
  const response = await fetch(`${API_BASE}/api/items/archive-stale`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeaders({ sessionToken, moderatorToken }),
    },
    body: JSON.stringify({ days }),
  });
  return parseJsonResponse(response);
}

export async function deleteItem(itemId, moderatorToken, sessionToken) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.deleteItem(itemId);
  const response = await fetch(
    `${API_BASE}/api/items/${encodeURIComponent(itemId)}`,
    {
      method: 'DELETE',
      headers: buildAuthHeaders({ sessionToken, moderatorToken }),
    }
  );
  return parseJsonResponse(response);
}

export async function downloadItemsCsv(moderatorToken, sessionToken) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.downloadItemsCsv();
  const response = await fetch(`${API_BASE}/api/items/export.csv`, {
    headers: buildAuthHeaders({ sessionToken, moderatorToken }),
  });
  if (!response.ok) {
    return parseJsonResponse(response);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'lost-and-found-export.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return { ok: true };
}

export async function fetchAlerts(signal) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.fetchAlerts();
  const response = await fetch(`${API_BASE}/api/alerts`, { signal });
  return parseJsonResponse(response);
}

export async function createAlert(payload) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.createAlert(payload);
  const { keyword, email } = payload;
  const response = await fetch(`${API_BASE}/api/alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ keyword, email }),
  });
  return parseJsonResponse(response);
}

export async function deleteAlert(alertId, moderatorToken, sessionToken) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.deleteAlert(alertId);
  const response = await fetch(
    `${API_BASE}/api/alerts/${encodeURIComponent(alertId)}`,
    {
      method: 'DELETE',
      headers: buildAuthHeaders({ sessionToken, moderatorToken }),
    }
  );
  return parseJsonResponse(response);
}

export async function fetchActivityLogs(signal) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.fetchActivityLogs();
  const response = await fetch(`${API_BASE}/api/activity`, { signal });
  return parseJsonResponse(response);
}

export async function registerUser(payload) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.registerUser(payload);
  const { name, email, password } = payload;
  const response = await fetch(`${API_BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  return parseJsonResponse(response);
}

export async function loginUser(payload) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.loginUser(payload);
  const { email, password } = payload;
  const response = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return parseJsonResponse(response);
}

export async function logoutUser() {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.logoutUser();
  return undefined;
}

export async function fetchCurrentUser(sessionToken, moderatorToken) {
  if (USE_DIRECT_APPWRITE) {
    return directAppwriteApi.fetchCurrentUser(sessionToken, moderatorToken);
  }
  const response = await fetch(`${API_BASE}/api/auth/me`, {
    headers: buildAuthHeaders({ sessionToken, moderatorToken }),
  });
  return parseJsonResponse(response);
}

export async function unlockModerator(passcode) {
  if (USE_DIRECT_APPWRITE) return directAppwriteApi.unlockModerator(passcode);
  const response = await fetch(`${API_BASE}/api/moderator/unlock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  return parseJsonResponse(response);
}

export function resolveImageUrl(imageUrl) {
  if (!imageUrl) return null;
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
  return `${API_BASE}${imageUrl}`;
}

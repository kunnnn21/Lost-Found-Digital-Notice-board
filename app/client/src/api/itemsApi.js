const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export const ITEM_CATEGORIES = [
  'Keys',
  'Electronics',
  'IDs & Wallets',
  'Bottles & Gear',
  'Bags & Clothing',
  'Other',
];

export const POST_TYPES = ['Found', 'Lost'];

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

export async function fetchHealth(signal) {
  const response = await fetch(`${API_BASE}/api/health`, { signal });
  return parseJsonResponse(response);
}

export async function fetchItems({
  query = '',
  status = 'Lost',
  category = 'All',
  postType = 'All',
  dateRange = 'all',
  includeFlagged = false,
  moderatorToken = '',
  signal,
} = {}) {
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
  const response = await fetch(`${API_BASE}/api/items/analytics`, { signal });
  return parseJsonResponse(response);
}

export async function reportLostItem({
  itemName,
  locationFound,
  contactEmail,
  postType = 'Found',
  category = 'Other',
  description = '',
  imageFile,
  sessionToken = '',
}) {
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

export async function claimLostItem(
  itemId,
  { claimedBy = '', claimerEmail = '', claimNote = '' } = {}
) {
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
  const response = await fetch(
    `${API_BASE}/api/items/${encodeURIComponent(itemId)}/unclaim`,
    { method: 'PATCH' }
  );
  return parseJsonResponse(response);
}

export async function contactItemPoster(itemId, { senderEmail, message }) {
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

export async function moderateItem(itemId, moderationStatus, moderatorToken) {
  const response = await fetch(
    `${API_BASE}/api/items/${encodeURIComponent(itemId)}/moderation`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...buildAuthHeaders({ moderatorToken }),
      },
      body: JSON.stringify({ moderationStatus }),
    }
  );
  return parseJsonResponse(response);
}

export async function archiveStaleItems(days = 30, moderatorToken) {
  const response = await fetch(`${API_BASE}/api/items/archive-stale`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeaders({ moderatorToken }),
    },
    body: JSON.stringify({ days }),
  });
  return parseJsonResponse(response);
}

export async function deleteItem(itemId, moderatorToken) {
  const response = await fetch(
    `${API_BASE}/api/items/${encodeURIComponent(itemId)}`,
    {
      method: 'DELETE',
      headers: buildAuthHeaders({ moderatorToken }),
    }
  );
  return parseJsonResponse(response);
}

export async function downloadItemsCsv(moderatorToken) {
  const response = await fetch(`${API_BASE}/api/items/export.csv`, {
    headers: buildAuthHeaders({ moderatorToken }),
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
  const response = await fetch(`${API_BASE}/api/alerts`, { signal });
  return parseJsonResponse(response);
}

export async function createAlert({ keyword, email }) {
  const response = await fetch(`${API_BASE}/api/alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ keyword, email }),
  });
  return parseJsonResponse(response);
}

export async function deleteAlert(alertId) {
  const response = await fetch(
    `${API_BASE}/api/alerts/${encodeURIComponent(alertId)}`,
    { method: 'DELETE' }
  );
  return parseJsonResponse(response);
}

export async function fetchActivityLogs(signal) {
  const response = await fetch(`${API_BASE}/api/activity`, { signal });
  return parseJsonResponse(response);
}

export async function registerUser({ name, email, password }) {
  const response = await fetch(`${API_BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  return parseJsonResponse(response);
}

export async function loginUser({ email, password }) {
  const response = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return parseJsonResponse(response);
}

export async function fetchCurrentUser(sessionToken, moderatorToken) {
  const response = await fetch(`${API_BASE}/api/auth/me`, {
    headers: buildAuthHeaders({ sessionToken, moderatorToken }),
  });
  return parseJsonResponse(response);
}

export async function unlockModerator(passcode) {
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

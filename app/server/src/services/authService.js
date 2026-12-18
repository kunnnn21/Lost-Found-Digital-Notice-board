import crypto from 'node:crypto';
import { ID } from 'node-appwrite';

export function createAuthService({
  endpoint,
  projectId,
  moderatorPasscode = '',
  managerTeamId = 'managers',
}) {
  const base = (endpoint || '').replace(/\/$/, '');
  const cleanPasscode = (moderatorPasscode || '').trim();
  const hmacSecret = crypto
    .createHash('sha256')
    .update(`${projectId || 'local'}:${cleanPasscode || crypto.randomUUID()}`)
    .digest('hex');

  function signModeratorToken() {
    const payload = Buffer.from(
      JSON.stringify({ role: 'moderator', iat: Date.now() })
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', hmacSecret)
      .update(payload)
      .digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifyModeratorToken(token) {
    if (!cleanPasscode || !token || typeof token !== 'string' || !token.includes('.')) {
      return false;
    }
    const [payload, sig] = token.split('.');
    const expected = crypto
      .createHmac('sha256', hmacSecret)
      .update(payload)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  async function callAppwriteAccount(path, { method = 'GET', body, sessionSecret } = {}) {
    if (!base || !projectId) {
      const err = new Error('Appwrite is not configured.');
      err.status = 503;
      throw err;
    }

    const headers = {
      'Content-Type': 'application/json',
      'X-Appwrite-Project': projectId,
    };
    if (sessionSecret) {
      headers['X-Appwrite-Session'] = sessionSecret;
    }

    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(data.message || `Auth request failed (${response.status})`);
      err.status = response.status;
      throw err;
    }
    return data;
  }

  return {
    hasPasscodeConfigured: Boolean(cleanPasscode),

    verifyPasscode(passcode) {
      if (!cleanPasscode || !passcode || passcode !== cleanPasscode) {
        return null;
      }
      return signModeratorToken();
    },

    async isManagerSession(sessionToken) {
      if (!sessionToken || !base || !projectId) return false;
      try {
        const res = await callAppwriteAccount('/teams', {
          method: 'GET',
          sessionSecret: sessionToken,
        });
        return Array.isArray(res.teams)
          ? res.teams.some((team) => team.$id === managerTeamId)
          : false;
      } catch {
        return false;
      }
    },

    async isModeratorRequest(req) {
      const token = req.headers['x-moderator-token'];
      if (verifyModeratorToken(token)) {
        return true;
      }
      const sessionToken = req.headers['x-appwrite-session'];
      return this.isManagerSession(sessionToken);
    },

    async register({ email, password, name }) {
      const user = await callAppwriteAccount('/account', {
        method: 'POST',
        body: { userId: ID.unique(), email, password, name },
      });
      const session = await callAppwriteAccount('/account/sessions/email', {
        method: 'POST',
        body: { email, password },
      });
      return {
        user: { id: user.$id, email: user.email, name: user.name },
        sessionToken: session.secret,
      };
    },

    async login({ email, password }) {
      const session = await callAppwriteAccount('/account/sessions/email', {
        method: 'POST',
        body: { email, password },
      });
      const user = await callAppwriteAccount('/account', {
        method: 'GET',
        sessionSecret: session.secret,
      });
      return {
        user: { id: user.$id, email: user.email, name: user.name },
        sessionToken: session.secret,
      };
    },

    async getUserFromSession(sessionToken) {
      if (!sessionToken) return null;
      try {
        const user = await callAppwriteAccount('/account', {
          method: 'GET',
          sessionSecret: sessionToken,
        });
        return { id: user.$id, email: user.email, name: user.name };
      } catch {
        return null;
      }
    },
  };
}

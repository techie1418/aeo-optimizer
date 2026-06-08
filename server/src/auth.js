import crypto from 'node:crypto';
import { config, authRequired } from './config.js';

/**
 * Simple shared-password gate. On successful login we hand back a token derived
 * from the password + a server secret (never the raw password), and the client
 * sends it as `Authorization: Bearer <token>` on every API call.
 */
function expectedToken() {
  return crypto
    .createHash('sha256')
    .update(`${config.app.password}::${config.app.sessionSecret}`)
    .digest('hex');
}

/** POST /api/login { password } → { token } | 401 */
export function loginHandler(req, res) {
  if (!authRequired()) return res.json({ token: 'open', authRequired: false });
  const { password } = req.body || {};
  if (typeof password === 'string' && safeEqual(password, config.app.password)) {
    return res.json({ token: expectedToken(), authRequired: true });
  }
  return res.status(401).json({ error: 'Incorrect password.' });
}

/** Express middleware protecting routes when a password is configured. */
export function requireAuth(req, res, next) {
  if (!authRequired()) return next();
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (token && safeEqual(token, expectedToken())) return next();
  return res.status(401).json({ error: 'Unauthorized — please log in.' });
}

/** Constant-time string comparison. */
function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

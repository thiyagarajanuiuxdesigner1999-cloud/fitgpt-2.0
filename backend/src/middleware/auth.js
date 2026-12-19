const jwt = require('jsonwebtoken');
const { HttpError } = require('../lib/http');
const { query } = require('../db');

function sign(user) {
  return jwt.sign({ sub: String(user.id) }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d',
  });
}

// Remember when each user last changed their password, so sessions from before it can be refused
// without a database round trip on every request.
const changedCache = new Map(); // userId -> { at: seconds | 0, until: ms }
const CACHE_MS = 60 * 1000;

async function passwordChangedAt(userId) {
  const hit = changedCache.get(userId);
  if (hit && hit.until > Date.now()) return hit.at;
  const { rows } = await query('SELECT password_changed_at FROM users WHERE id=$1', [userId]);
  if (!rows[0]) return null; // account deleted
  const at = rows[0].password_changed_at ? Math.floor(new Date(rows[0].password_changed_at).getTime() / 1000) : 0;
  changedCache.set(userId, { at, until: Date.now() + CACHE_MS });
  return at;
}

const forgetPasswordChange = (userId) => changedCache.delete(Number(userId));

// Record the day a user was last active, at most once per user per day (in memory), never blocking the request.
const seenToday = new Map(); // userId -> 'YYYY-MM-DD'
function markActive(userId) {
  const day = new Date().toISOString().slice(0, 10);
  if (seenToday.get(userId) === day) return;
  seenToday.set(userId, day);
  query('UPDATE users SET last_active_on=CURRENT_DATE WHERE id=$1 AND last_active_on IS DISTINCT FROM CURRENT_DATE', [userId])
    .catch((e) => { seenToday.delete(userId); console.error('markActive failed', e.message); });
}

// Reads the user from the token if there is a valid one, but lets the request through either way.
function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    try { req.userId = Number(jwt.verify(token, process.env.JWT_SECRET).sub); } catch { /* ignore */ }
  }
  next();
}

async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Not signed in'));
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next(new HttpError(401, 'Session expired, please sign in again'));
  }
  try {
    const userId = Number(payload.sub);
    const changed = await passwordChangedAt(userId);
    if (changed === null) return next(new HttpError(401, 'Account not found, please sign in again'));
    // Tokens are issued with whole-second iat; a token from the same second as the change is the new one.
    if (changed && payload.iat < changed) return next(new HttpError(401, 'Your password was changed. Please sign in again'));
    req.userId = userId;
    markActive(userId);
    next();
  } catch (e) {
    next(e);
  }
}

module.exports = { sign, requireAuth, optionalAuth, forgetPasswordChange };

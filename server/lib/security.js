import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;
const COST = { N: 16384, r: 8, p: 1 };

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, KEY_LENGTH, COST);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, salt, expected] = stored.split('$');
  if (scheme !== 'scrypt') return false;
  const key = await scryptAsync(password, Buffer.from(salt, 'base64'), KEY_LENGTH, COST);
  return timingSafeEqual(key, Buffer.from(expected, 'base64'));
}

export const newToken = () => randomBytes(32).toString('base64url');
/** Only the hash is stored, so a leaked database does not leak live sessions. */
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

/** Fixed-window limiter held in memory; enough for a single-process deployment. */
export function createRateLimiter({ limit, windowMs }) {
  const hits = new Map();
  return (key, now = Date.now()) => {
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    entry.count += 1;
    return entry.count <= limit;
  };
}

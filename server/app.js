import http from 'node:http';
import { HttpError } from './lib/errors.js';
import { createRateLimiter } from './lib/security.js';
import { createStaticHandler } from './lib/static.js';
import { safeTimeZone } from './lib/dates.js';
import { createServices } from './services/index.js';
import { createApi } from './routes/index.js';

const COOKIE = 'ppt_session';
const MAX_BODY_BYTES = 100_000;
const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};

export function createApp({ db, config, services = createServices({ db, config }) }) {
  const router = createApi({ db, config, services });
  const serveStatic = createStaticHandler(config.publicDir);
  const allowSignIn = createRateLimiter({ limit: config.signInLimit ?? 20, windowMs: 10 * 60_000 });

  async function handleApi(req, res, pathname) {
    const route = router.match(req.method, pathname);
    if (!route) throw new HttpError(404, 'This address does not exist.');
    if (route === 'method-not-allowed') throw new HttpError(405, 'This address does not support that method.');
    if (req.method !== 'GET') rejectCrossSite(req);
    if (route.options.limited && !allowSignIn(clientAddress(req, config))) {
      throw new HttpError(429, 'Too many attempts. Wait ten minutes, then try again.');
    }

    const token = readCookie(req, COOKIE);
    const user = services.users.userForSession(token);
    if (!user && !route.options.public) throw new HttpError(401, 'Sign in to continue.');

    const cookie = (value, maxAge) => res.setHeader('Set-Cookie',
      `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${config.production ? '; Secure' : ''}`);
    const session = { token, start: (value) => cookie(value, config.sessionDays * 86_400), end: () => cookie('', 0) };
    const result = await route.handler({
      user, session, params: route.params, timeZone: safeTimeZone(req.headers['x-time-zone']),
      body: req.method === 'GET' ? {} : await readJson(req),
    });
    sendJson(res, 200, result);
  }

  return http.createServer(async (req, res) => {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);
    const pathname = (req.url ?? '/').split('?')[0];
    try {
      if (pathname.startsWith('/api/')) await handleApi(req, res, pathname);
      else if (req.method === 'GET' || req.method === 'HEAD') await serveStatic(req, res, pathname);
      else throw new HttpError(405, 'This address does not support that method.');
    } catch (error) {
      if (res.headersSent) { res.destroy(); return; }
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.message, fields: error.fields });
      } else {
        console.error(`${req.method} ${pathname}`, error);
        sendJson(res, 500, { error: 'Something failed on the server. Try again in a moment.' });
      }
    }
  });
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

/** SameSite cookies already block most cross-site requests; this also covers older browsers. */
function rejectCrossSite(req) {
  const { origin, host } = req.headers;
  if (!origin) return;
  let originHost = null;
  try { originHost = new URL(origin).host; } catch { /* "null" origins are rejected below */ }
  if (originHost !== host) throw new HttpError(403, 'This request came from another site.');
}

const clientAddress = (req, config) =>
  (config.clientIpHeader && req.headers[config.clientIpHeader]) ||
  (config.trustProxy && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;

function readCookie(req, name) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, value] = part.trim().split('=');
    if (key === name) return value || null;
  }
  return null;
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'This request is too large.');
    chunks.push(chunk);
  }
  if (size === 0) return {};
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'Send the request as JSON.');
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {}; } catch { throw new HttpError(400, 'The request is not valid JSON.'); }
}

// One process: the API under /api and, when built, the app's files everywhere else.

import { createHash, randomBytes } from 'node:crypto';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import serveStatic from '@fastify/static';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import type { Changes } from '../src/lib/store/store';
import type { Db } from './db';
import type { Verify } from './google';
import { loginBody, syncBody } from './schema';
import { sync } from './sync';

export interface Options {
  db: Db;
  /** null when no Google client ID is configured: sign-in is off. */
  verify: Verify | null;
  secureCookie?: boolean;
  staticDir?: string;
  /** Addresses of the proxy in front, so the rate limit sees each visitor's own. */
  trustProxy?: string | false;
  logger?: boolean;
  now?: () => number;
}

const COOKIE = 'fb_session';
const YEAR_MS = 365 * 24 * 3_600_000;
const RENEW_AFTER_MS = 24 * 3_600_000;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

interface User {
  id: number;
  email: string;
  name: string;
  default_book_id: string;
}

export const buildApp = async ({ db, verify, secureCookie = true, staticDir, trustProxy = false, logger = false, now = Date.now }: Options) => {
  const app = Fastify({ logger, trustProxy, bodyLimit: 2 * 1024 * 1024 });
  await app.register(cookie);
  await app.register(rateLimit, { global: false });

  const setCookie = (reply: FastifyReply, token: string) =>
    reply.setCookie(COOKIE, token, { path: '/api', httpOnly: true, secure: secureCookie, sameSite: 'lax', maxAge: YEAR_MS / 1000 });

  /** The signed-in user, or a 401. Sessions last a year and renew with use. */
  const signedIn = (request: FastifyRequest, reply: FastifyReply): User | null => {
    const token = request.cookies[COOKIE];
    const at = now();
    const found = token
      ? (db
          .prepare(
            `SELECT u.id, u.email, u.name, u.default_book_id, s.last_seen_at FROM sessions s JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = ? AND s.expires_at > ?`,
          )
          .get(hash(token), at) as (User & { last_seen_at: number }) | undefined)
      : undefined;
    if (!token || !found) {
      void reply.code(401).send({ error: 'signed-out' });
      return null;
    }
    if (at - found.last_seen_at > RENEW_AFTER_MS) {
      db.prepare('UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE token_hash = ?').run(at, at + YEAR_MS, hash(token));
      setCookie(reply, token);
    }
    return found;
  };

  // Another site can make a browser send a form, but not a JSON request without permission (CORS), which is never
  // given here. This matters because other subdomains count as the "same site" to the cookie.
  app.addHook('onRequest', async (request, reply) => {
    if (request.url.startsWith('/api/') && request.method !== 'GET' && !request.headers['content-type']?.startsWith('application/json')) {
      return reply.code(415).send({ error: 'json-only' });
    }
  });

  app.get('/api/health', async () => ({ ok: true }));

  app.post<{ Body: { credential: string; defaultBookId: string } }>(
    '/api/auth/google',
    { schema: { body: loginBody }, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (!verify) return reply.code(503).send({ error: 'sign-in-off' });
      let google;
      try {
        google = await verify(request.body.credential);
      } catch (error) {
        request.log.warn({ error }, 'Google token refused');
        return reply.code(401).send({ error: 'bad-credential' });
      }
      const at = now();
      db.prepare(
        `INSERT INTO users (google_sub, email, name, default_book_id, created_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (google_sub) DO UPDATE SET email = excluded.email, name = excluded.name`,
      ).run(google.sub, google.email, google.name, request.body.defaultBookId, at);
      const user = db.prepare('SELECT id, email, name, default_book_id FROM users WHERE google_sub = ?').get(google.sub) as User;

      // The account's quick-add book may have been deleted since; then use another, or the phone's.
      const gone = db.prepare('SELECT 1 FROM books WHERE user_id = ? AND client_id = ? AND deleted_at IS NOT NULL');
      if (gone.get(user.id, user.default_book_id)) {
        const other = db.prepare('SELECT client_id FROM books WHERE user_id = ? AND deleted_at IS NULL LIMIT 1').get(user.id) as
          | { client_id: string }
          | undefined;
        user.default_book_id = other?.client_id ?? request.body.defaultBookId;
        db.prepare('UPDATE users SET default_book_id = ? WHERE id = ?').run(user.default_book_id, user.id);
      }

      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(at);
      const token = randomBytes(32).toString('base64url');
      db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)').run(
        hash(token),
        user.id,
        at,
        at + YEAR_MS,
        at,
      );
      setCookie(reply, token);
      return { user: { id: user.id, email: user.email, name: user.name }, defaultBookId: user.default_book_id };
    },
  );

  app.post('/api/auth/logout', async (request, reply) => {
    const token = request.cookies[COOKIE];
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash(token));
    reply.clearCookie(COOKIE, { path: '/api' });
    return { ok: true };
  });

  app.post<{ Body: { since: number; changes: Changes } }>('/api/sync', { schema: { body: syncBody } }, async (request, reply) => {
    const user = signedIn(request, reply);
    if (!user) return reply;
    return sync(db, user.id, request.body.since, request.body.changes, now());
  });

  /** Removes the account and, through the foreign keys, everything in it. */
  app.delete('/api/account', async (request, reply) => {
    const user = signedIn(request, reply);
    if (!user) return reply;
    db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
    reply.clearCookie(COOKIE, { path: '/api' });
    return { ok: true };
  });

  if (staticDir) {
    await app.register(serveStatic, {
      root: staticDir,
      cacheControl: false,
      setHeaders: (res, path) => {
        // Files in /assets have a hash in their name; everything else must be checked again each time.
        res.setHeader('Cache-Control', path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
  }
  app.setNotFoundHandler((request, reply) => {
    if (staticDir && request.method === 'GET' && !request.url.startsWith('/api')) return reply.sendFile('index.html');
    return reply.code(404).send({ error: 'not-found' });
  });

  return app;
};

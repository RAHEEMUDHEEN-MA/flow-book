// One process: the API under /api and, when built, the app's files everywhere else.

import { createHash, randomBytes } from 'node:crypto';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import serveStatic from '@fastify/static';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import type { Changes } from '../src/lib/store/store';
import { purgeExpiredSessions, type Db } from './db';
import type { Verify } from './google';
import { newCode, hashCode, normalizeCode } from './recovery';
import { guestBody, linkBody, loginBody, recoverBody, syncBody } from './schema';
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
  is_guest: number;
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
            `SELECT u.id, u.email, u.name, u.default_book_id, u.is_guest, s.last_seen_at FROM sessions s JOIN users u ON u.id = s.user_id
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

  /** Ends every session of the user except the one making this request, e.g. after the account's credentials change. */
  const endOtherSessions = (request: FastifyRequest, userId: number) => {
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(userId, hash(request.cookies[COOKIE] ?? ''));
  };

  // Another site can make a browser send a form, but not a JSON request without permission (CORS), which is never
  // given here. This matters because other subdomains count as the "same site" to the cookie.
  app.addHook('onRequest', async (request, reply) => {
    if (request.url.startsWith('/api/') && request.method !== 'GET' && !request.headers['content-type']?.startsWith('application/json')) {
      return reply.code(415).send({ error: 'json-only' });
    }
  });

  // Things a browser should never guess: no sniffing, no framing, no referrer to other sites; and nothing under /api is kept.
  app.addHook('onSend', async (request, reply) => {
    void reply.header('X-Content-Type-Options', 'nosniff').header('X-Frame-Options', 'DENY').header('Referrer-Policy', 'same-origin');
    if (request.url.startsWith('/api/')) void reply.header('Cache-Control', 'no-store');
  });

  app.get('/api/health', async () => ({ ok: true }));

  /** The reply every way of entering gives: who this is, and which book is the account's quick-add book. */
  const accountReply = (user: User) => ({
    user: { id: user.id, email: user.email, name: user.name, guest: user.is_guest === 1 },
    defaultBookId: user.default_book_id,
  });

  /** Starts a session for the user and sets its cookie. The account's quick-add book may have been deleted: then use another, or the phone's. */
  const startSession = (reply: FastifyReply, user: User, phoneBookId: string) => {
    const at = now();
    const gone = db.prepare('SELECT 1 FROM books WHERE user_id = ? AND client_id = ? AND deleted_at IS NOT NULL');
    if (gone.get(user.id, user.default_book_id)) {
      const other = db.prepare('SELECT client_id FROM books WHERE user_id = ? AND deleted_at IS NULL LIMIT 1').get(user.id) as
        | { client_id: string }
        | undefined;
      user.default_book_id = other?.client_id ?? phoneBookId;
      db.prepare('UPDATE users SET default_book_id = ? WHERE id = ?').run(user.default_book_id, user.id);
    }
    purgeExpiredSessions(db, at);
    const token = randomBytes(32).toString('base64url');
    db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)').run(
      hash(token),
      user.id,
      at,
      at + YEAR_MS,
      at,
    );
    setCookie(reply, token);
    return accountReply(user);
  };

  const USER = 'SELECT id, email, name, default_book_id, is_guest FROM users';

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
      db.prepare(
        `INSERT INTO users (google_sub, email, name, default_book_id, created_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (google_sub) DO UPDATE SET email = excluded.email, name = excluded.name`,
      ).run(google.sub, google.email, google.name, request.body.defaultBookId, now());
      const user = db.prepare(`${USER} WHERE google_sub = ?`).get(google.sub) as User;
      return startSession(reply, user, request.body.defaultBookId);
    },
  );

  /** A guest: a name and nothing else. The code that gets them back in is asked for later, under /api/auth/recovery-code. */
  app.post<{ Body: { name: string; defaultBookId: string } }>(
    '/api/auth/guest',
    { schema: { body: guestBody }, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const name = request.body.name.trim().slice(0, 40);
      if (!name) return reply.code(400).send({ error: 'name-needed' });
      const made = db
        .prepare("INSERT INTO users (google_sub, email, name, default_book_id, created_at, is_guest) VALUES (?, '', ?, ?, ?, 1)")
        .run(`guest:${randomBytes(16).toString('hex')}`, name, request.body.defaultBookId, now());
      const user = db.prepare(`${USER} WHERE id = ?`).get(made.lastInsertRowid) as User;
      return startSession(reply, user, request.body.defaultBookId);
    },
  );

  /** Back into a guest account with its code, on a new phone or after the session ran out. */
  app.post<{ Body: { code: string; defaultBookId: string } }>(
    '/api/auth/recover',
    { schema: { body: recoverBody }, config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const code = normalizeCode(request.body.code);
      const user = code ? (db.prepare(`${USER} WHERE recovery_hash = ? AND is_guest = 1`).get(hashCode(code)) as User | undefined) : undefined;
      if (!user) return reply.code(401).send({ error: 'bad-code' });
      return startSession(reply, user, request.body.defaultBookId);
    },
  );

  /**
   * Makes a new recovery code for the signed-in guest. Only the hash is kept, so a code can be shown once: asking
   * again makes another, and the old one stops working.
   */
  app.post('/api/auth/recovery-code', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (request, reply) => {
    const user = signedIn(request, reply);
    if (!user) return reply;
    if (!user.is_guest) return reply.code(409).send({ error: 'not-a-guest' });
    const code = newCode();
    db.prepare('UPDATE users SET recovery_hash = ? WHERE id = ?').run(hashCode(code.replace(/-/g, '')), user.id);
    // A new code is what a guest makes when the old one may be known to someone else: that someone must lose their way in too.
    endOtherSessions(request, user.id);
    return { code };
  });

  /** A guest adds Google: the same account and data, now with a Google sign-in. A Google account already in use is refused. */
  app.post<{ Body: { credential: string } }>(
    '/api/auth/link-google',
    { schema: { body: linkBody }, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (!verify) return reply.code(503).send({ error: 'sign-in-off' });
      const user = signedIn(request, reply);
      if (!user) return reply;
      if (!user.is_guest) return reply.code(409).send({ error: 'not-a-guest' });
      let google;
      try {
        google = await verify(request.body.credential);
      } catch (error) {
        request.log.warn({ error }, 'Google token refused');
        return reply.code(401).send({ error: 'bad-credential' });
      }
      if (db.prepare('SELECT 1 FROM users WHERE google_sub = ?').get(google.sub)) return reply.code(409).send({ error: 'google-in-use' });
      // The guest was checked before waiting for Google, so another link may have finished since: only a still-guest account changes.
      const linked = db
        .prepare('UPDATE users SET google_sub = ?, email = ?, name = ?, is_guest = 0, recovery_hash = NULL WHERE id = ? AND is_guest = 1')
        .run(google.sub, google.email, google.name, user.id);
      if (!linked.changes) return reply.code(409).send({ error: 'not-a-guest' });
      endOtherSessions(request, user.id);
      return accountReply(db.prepare(`${USER} WHERE id = ?`).get(user.id) as User);
    },
  );

  app.post('/api/auth/logout', async (request, reply) => {
    const token = request.cookies[COOKIE];
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash(token));
    reply.clearCookie(COOKIE, { path: '/api' });
    return { ok: true };
  });

  /** Signs the account out on every phone, this one included. */
  app.post('/api/auth/logout-all', async (request, reply) => {
    const user = signedIn(request, reply);
    if (!user) return reply;
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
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

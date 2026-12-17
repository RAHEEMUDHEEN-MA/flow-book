import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { buildApp } from './app';
import { openDb, purgeAbandonedGuests, purgeExpiredSessions } from './db';
import { googleVerifier } from './google';

const env = process.env;
const production = env.NODE_ENV === 'production';
const file = resolve(env.DB_FILE ?? 'data/flow-book.db');
mkdirSync(dirname(file), { recursive: true });

const staticDir = resolve(env.STATIC_DIR ?? 'dist');
const db = openDb(file);
const app = await buildApp({
  db,
  verify: env.GOOGLE_CLIENT_ID ? googleVerifier(env.GOOGLE_CLIENT_ID) : null,
  secureCookie: production,
  staticDir: existsSync(staticDir) ? staticDir : undefined,
  // nginx on the same machine (or the Docker network) is in front.
  trustProxy: production ? 'loopback, uniquelocal' : false,
  logger: true,
});

const tidy = () => {
  purgeExpiredSessions(db, Date.now());
  purgeAbandonedGuests(db, Date.now());
};
tidy();
const purger = setInterval(tidy, 6 * 3_600_000);
purger.unref();

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void app.close().then(() => {
      db.close();
      process.exit(0);
    });
  });
}

await app.listen({ port: Number(env.PORT ?? 8787), host: env.HOST ?? '127.0.0.1' });

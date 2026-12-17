// SQLite. Each migration runs once, in order; never edit one that has shipped, add another.

import Database from 'better-sqlite3';

export type Db = Database.Database;

export const MIGRATIONS = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    google_sub TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    default_book_id TEXT,
    seq INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL
  );
  CREATE TABLE books (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL,
    name TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER,
    seq INTEGER NOT NULL,
    PRIMARY KEY (user_id, client_id)
  );
  CREATE TABLE entries (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL,
    book_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
    occurred_at INTEGER NOT NULL,
    description TEXT NOT NULL,
    note TEXT NOT NULL,
    tags TEXT NOT NULL,
    source TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER,
    seq INTEGER NOT NULL,
    PRIMARY KEY (user_id, client_id)
  );
  CREATE TABLE word_rules (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    word TEXT NOT NULL,
    tags TEXT NOT NULL,
    uses INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    seq INTEGER NOT NULL,
    PRIMARY KEY (user_id, word)
  );
  CREATE INDEX books_seq ON books (user_id, seq);
  CREATE INDEX entries_seq ON entries (user_id, seq);
  CREATE INDEX word_rules_seq ON word_rules (user_id, seq);
  CREATE INDEX sessions_user ON sessions (user_id);
  `,
  // Guest accounts. Added with ALTER, not a rebuilt table: dropping users would cascade through every entry.
  // A guest has a made-up google_sub ("guest:...") and no email; linking Google replaces the sub.
  `
  ALTER TABLE users ADD COLUMN is_guest INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE users ADD COLUMN recovery_hash TEXT;
  CREATE UNIQUE INDEX users_recovery ON users (recovery_hash) WHERE recovery_hash IS NOT NULL;
  `,
];

export const openDb = (file: string): Db => {
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  const done = db.pragma('user_version', { simple: true }) as number;
  MIGRATIONS.slice(done).forEach((sql, i) => {
    db.transaction(() => {
      db.exec(sql);
      db.pragma(`user_version = ${done + i + 1}`);
    })();
  });
  return db;
};

/** Sessions past their end are useless; without this they stay in the table for as long as nobody signs in. */
export const purgeExpiredSessions = (db: Db, now: number) => db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now).changes;

/**
 * Guests nobody can get back into and who left nothing: no session, no recovery code, no entries or word rules, and
 * made more than a week ago (so one still being set up is kept). Their books don't count: signing in as a guest makes
 * an empty default one at once. Anyone with an entry is never touched here.
 */
export const purgeAbandonedGuests = (db: Db, now: number) =>
  db
    .prepare(
      `DELETE FROM users WHERE is_guest = 1 AND recovery_hash IS NULL AND created_at < ?
       AND NOT EXISTS (SELECT 1 FROM sessions WHERE sessions.user_id = users.id)
       AND NOT EXISTS (SELECT 1 FROM entries WHERE entries.user_id = users.id)
       AND NOT EXISTS (SELECT 1 FROM word_rules WHERE word_rules.user_id = users.id)`,
    )
    .run(now - 7 * 24 * 3_600_000).changes;

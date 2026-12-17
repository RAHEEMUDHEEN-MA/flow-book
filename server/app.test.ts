// The server and the app's own store and sync code, together, with a stand-in for Google.

import 'fake-indexeddb/auto';
import Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError, type Send } from '../src/lib/api';
import { linkGoogle, recover, signIn, startGuest } from '../src/lib/session';
import { createStore } from '../src/lib/store/store';
import { syncOnce } from '../src/lib/sync';
import { buildApp } from './app';
import { MIGRATIONS, openDb, purgeAbandonedGuests, purgeExpiredSessions, type Db } from './db';

let db: Db;
let app: Awaited<ReturnType<typeof buildApp>>;
let phones = 0;

beforeEach(async () => {
  db = openDb(':memory:');
  // The "credential" is just the person's name here.
  app = await buildApp({ db, verify: async (who) => ({ sub: who, email: `${who}@example.com`, name: who }), secureCookie: false });
});

/** A phone: its own storage and its own cookie jar. */
const phone = (now?: () => number) => {
  const store = createStore({ name: `phone-${++phones}`, now });
  let cookie = '';
  const send: Send = async <T>(method: 'POST' | 'DELETE', path: string, body: unknown) => {
    const res = await app.inject({ method, url: `/api${path}`, payload: body as object, headers: { cookie } });
    const set = res.cookies.find((c) => c.name === 'fb_session');
    if (set) cookie = `fb_session=${set.value}`;
    if (res.statusCode >= 400) throw new ApiError(res.statusCode);
    return res.json() as T;
  };
  return {
    store,
    send,
    login: (who: string, replace = () => true) => signIn(store, send, who, replace),
    guest: (name: string, replace = () => true) => startGuest(store, send, name, replace),
    recover: (code: string, replace = () => true) => recover(store, send, code, replace),
    code: async () => (await send<{ code: string }>('POST', '/auth/recovery-code', {})).code,
    sync: () => syncOnce(store, send),
  };
};

const chai = { type: 'expense', amountPaise: 12000, description: 'chai', source: 'quick' } as const;
const count = (table: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
const words = async (p: ReturnType<typeof phone>) => (await p.store.listEntries()).map((e) => e.description).sort();

describe('sign-in and sync', () => {
  it('uploads entries made before sign-in, once, however often it syncs', async () => {
    const a = phone();
    await a.store.addEntry(chai);
    await a.login('asha');
    await a.sync();
    await a.sync();
    expect(count('entries')).toBe(1);
    expect(await a.store.listOutbox()).toEqual([]);
  });

  it('a repeated upload after a lost reply makes no duplicate', async () => {
    const a = phone();
    await a.login('asha');
    await a.store.addEntry(chai);
    const lost: Send = async (...args) => {
      await a.send(...args);
      throw new Error('reply lost');
    };
    await expect(syncOnce(a.store, lost)).rejects.toThrow('reply lost');
    await a.sync();
    expect(count('entries')).toBe(1);
  });

  it('a second phone gets the entries and one Personal book', async () => {
    const a = phone();
    await a.store.addEntry(chai);
    await a.login('asha');
    const b = phone();
    await b.store.addEntry({ ...chai, description: 'milk' });
    await b.login('asha');
    await a.sync();
    expect(await words(a)).toEqual(['chai', 'milk']);
    expect(await words(b)).toEqual(['chai', 'milk']);
    for (const p of [a, b]) expect((await p.store.listBooks()).map((x) => x.name)).toEqual(['Personal']);
    const book = await a.store.defaultBookId();
    expect(await b.store.defaultBookId()).toBe(book);
    expect((await b.store.listEntries()).every((e) => e.bookId === book)).toBe(true);
  });

  it('edits, deletes and word memory reach the other phone', async () => {
    const a = phone();
    const b = phone();
    await a.login('asha');
    const first = await a.store.addEntry(chai);
    const second = await a.store.addEntry({ ...chai, description: 'bus' });
    await a.sync();
    await b.login('asha');
    await a.store.updateEntry(first.clientId, { amountPaise: 1500, tags: ['food'] });
    await a.store.deleteEntry(second.clientId);
    await a.sync();
    await b.sync();
    expect(await b.store.listEntries()).toMatchObject([{ description: 'chai', amountPaise: 1500 }]);
    expect((await b.store.addEntry(chai)).tags).toEqual(['food']);
  });

  it('the newer edit wins, and a clock set ahead does not win for ever', async () => {
    const ahead = phone(() => Date.now() + 86_400_000);
    const b = phone();
    await ahead.login('asha');
    const entry = await ahead.store.addEntry(chai);
    await ahead.sync();
    await b.login('asha');
    await new Promise((r) => setTimeout(r, 5));
    await b.store.updateEntry(entry.clientId, { description: 'corrected' });
    await b.sync();
    await ahead.sync();
    expect(await words(ahead)).toEqual(['corrected']);
  });

  it('asks before replacing another account’s data on the same phone', async () => {
    const a = phone();
    await a.login('asha');
    await a.store.addEntry(chai);
    expect(await a.login('bilal', () => false)).toBeNull();
    expect(await a.store.listEntries()).toHaveLength(1);
    await a.login('bilal');
    expect(await a.store.listEntries()).toEqual([]);
  });
});

describe('older entries', () => {
  it('syncs an entry saved before notes existed', async () => {
    const a = phone();
    await a.login('asha');
    const entry = await a.store.addEntry(chai);
    const old: Partial<typeof entry> = { ...entry };
    delete old.note;
    await a.send('POST', '/sync', { since: 0, changes: { books: [], entries: [old], wordRules: [] } });
    expect(count('entries')).toBe(1);
  });
});

describe('one user cannot touch another’s data', () => {
  it('neither reads it nor changes it by reusing its IDs', async () => {
    const a = phone();
    await a.login('asha');
    const entry = await a.store.addEntry(chai);
    await a.sync();

    const mallory = phone();
    await mallory.login('mallory');
    const pulled = await mallory.send<{ entries: unknown[] }>('POST', '/sync', { since: 0, changes: { books: [], entries: [], wordRules: [] } });
    expect(pulled.entries).toEqual([]);

    await mallory.send('POST', '/sync', { since: 0, changes: { books: [], entries: [{ ...entry, description: 'stolen' }], wordRules: [] } });
    await a.sync();
    expect(await words(a)).toEqual(['chai']);
    const mine = db.prepare("SELECT description FROM entries e JOIN users u ON u.id = e.user_id WHERE u.google_sub = 'asha'").all();
    expect(mine).toEqual([{ description: 'chai' }]);
  });

  it('refuses requests without a session, or not sent as JSON', async () => {
    const stranger = phone();
    await expect(stranger.sync()).rejects.toMatchObject({ status: 401 });
    await expect(stranger.send('DELETE', '/account', {})).rejects.toMatchObject({ status: 401 });
    const form = await app.inject({ method: 'POST', url: '/api/auth/logout', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'a=1' });
    expect(form.statusCode).toBe(415);
  });

  it('refuses a made-up user ID and bad amounts', async () => {
    const a = phone();
    await a.login('asha');
    const entry = await a.store.addEntry(chai);
    const changes = (e: object) => ({ since: 0, changes: { books: [], entries: [e], wordRules: [] } });
    await expect(a.send('POST', '/sync', changes({ ...entry, amountPaise: -5 }))).rejects.toMatchObject({ status: 400 });
    // Unknown fields are dropped, so this is stored for the signed-in user.
    await a.send('POST', '/sync', changes({ ...entry, user_id: 999 }));
    expect(count('entries')).toBe(1);
  });

  it('account deletion removes everything of that user only', async () => {
    const a = phone();
    const b = phone();
    await a.store.addEntry(chai);
    await a.login('asha');
    await b.store.addEntry(chai);
    await b.login('bilal');
    await a.send('DELETE', '/account', {});
    expect([count('users'), count('entries'), count('books'), count('sessions')]).toEqual([1, 1, 1, 1]);
    await expect(a.sync()).rejects.toMatchObject({ status: 401 });
  });

  it('signing out ends the session', async () => {
    const a = phone();
    await a.login('asha');
    await a.send('POST', '/auth/logout', {});
    await expect(a.sync()).rejects.toMatchObject({ status: 401 });
  });
});

describe('guest accounts', () => {
  it('a name is enough: the account exists, is marked as a guest and syncs', async () => {
    const a = phone();
    const account = await a.guest('swift-otter-42');
    expect(account).toMatchObject({ name: 'swift-otter-42', email: '', guest: true });
    await a.store.addEntry(chai);
    await a.sync();
    expect(count('entries')).toBe(1);
  });

  it('keeps the entries made on the phone before, uploads them once and clears nothing', async () => {
    const a = phone();
    await a.store.addEntry(chai);
    await a.store.addEntry({ ...chai, description: 'milk' });
    await a.guest('bold-owl-11');
    await a.sync();
    await a.sync();
    expect(await words(a)).toEqual(['chai', 'milk']);
    expect(count('entries')).toBe(2);
    expect(count('books')).toBe(1);
  });

  it('two guests with the same name are two accounts, and neither sees the other’s entries', async () => {
    const a = phone();
    const b = phone();
    await a.guest('same-name-10');
    await b.guest('same-name-10');
    await a.store.addEntry(chai);
    await a.sync();
    await b.sync();
    expect(await words(b)).toEqual([]);
    expect(count('users')).toBe(2);
  });

  it('a recovery code brings the entries to a new phone, and a wrong one is refused', async () => {
    const a = phone();
    await a.guest('swift-otter-42');
    await a.store.addEntry(chai);
    await a.sync();
    const code = await a.code();
    expect(code).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/);

    const b = phone();
    await expect(b.recover('AAAA-AAAA-AAAA-AAAA')).rejects.toMatchObject({ status: 401 });
    await expect(b.recover('nonsense')).rejects.toMatchObject({ status: 401 });
    // Typed any way a person might: lower case, spaces instead of dashes.
    expect(await b.recover(code.toLowerCase().replace(/-/g, ' '))).toMatchObject({ guest: true });
    expect(await words(b)).toEqual(['chai']);
    expect((await b.store.listBooks()).map((x) => x.name)).toEqual(['Personal']);
  });

  it('a new code replaces the old one', async () => {
    const a = phone();
    await a.guest('swift-otter-42');
    const first = await a.code();
    const second = await a.code();
    expect(second).not.toBe(first);
    await expect(phone().recover(first)).rejects.toMatchObject({ status: 401 });
    expect(await phone().recover(second)).not.toBeNull();
  });

  it('keeps only a hash of the code, and no code before one is asked for', async () => {
    const a = phone();
    await a.guest('swift-otter-42');
    expect(db.prepare('SELECT recovery_hash FROM users').get()).toEqual({ recovery_hash: null });
    const code = await a.code();
    const stored = (db.prepare('SELECT recovery_hash AS h FROM users').get() as { h: string }).h;
    expect(stored).toMatch(/^[0-9a-f]{64}$/);
    expect(stored).not.toContain(code.replace(/-/g, ''));
  });

  it('a Google account has no recovery code, and a code needs a session', async () => {
    const g = phone();
    await g.login('asha');
    await expect(g.code()).rejects.toMatchObject({ status: 409 });
    await expect(phone().code()).rejects.toMatchObject({ status: 401 });
  });

  it('adding Google keeps the entries and the code stops working', async () => {
    const a = phone();
    await a.guest('swift-otter-42');
    await a.store.addEntry(chai);
    await a.sync();
    const code = await a.code();
    expect(await linkGoogle(a.send, 'asha')).toMatchObject({ user: { guest: false, email: 'asha@example.com' } });
    expect(count('users')).toBe(1);
    expect(count('entries')).toBe(1);
    await expect(phone().recover(code)).rejects.toMatchObject({ status: 401 });
    // Signing in with Google on another phone now reaches the same entries.
    const b = phone();
    await b.login('asha');
    expect(await words(b)).toEqual(['chai']);
  });

  it('refuses a Google account that already has its own entries, and changes nothing', async () => {
    const g = phone();
    await g.login('asha');
    await g.store.addEntry(chai);
    await g.sync();
    const a = phone();
    await a.guest('swift-otter-42');
    await expect(linkGoogle(a.send, 'asha')).rejects.toMatchObject({ status: 409 });
    expect((db.prepare('SELECT is_guest FROM users WHERE name = ?').get('swift-otter-42') as { is_guest: number }).is_guest).toBe(1);
  });

  it('refuses an empty name', async () => {
    await expect(phone().guest('   ')).rejects.toMatchObject({ status: 400 });
  });

  it('does not let the person in as a guest when the server cannot be reached, and leaves their entries alone', async () => {
    const a = phone();
    await a.store.addEntry(chai);
    const down: Send = async () => {
      throw new Error('offline');
    };
    await expect(startGuest(a.store, down, 'swift-otter-42', () => true)).rejects.toThrow('offline');
    expect(await words(a)).toEqual(['chai']);
    expect(await a.store.getMeta('owner')).toBeUndefined();
  });

  it('keeps the data when the database is upgraded from before guests', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'flowbook-'));
    const file = join(dir, 'v1.db');
    // A database as the first release left it, with a user and an entry.
    const v1 = new Database(file);
    v1.pragma('foreign_keys = ON');
    v1.exec(MIGRATIONS[0]);
    v1.pragma('user_version = 1');
    v1.prepare("INSERT INTO users (google_sub, email, name, default_book_id, created_at) VALUES ('s', 'e', 'n', 'b', 1)").run();
    v1.prepare("INSERT INTO entries VALUES (1, 'c', 'b', 'expense', 100, 1, 'chai', '', '[]', 'quick', 1, NULL, 1)").run();
    v1.close();

    const upgraded = openDb(file);
    expect(upgraded.prepare('SELECT is_guest, recovery_hash FROM users').get()).toEqual({ is_guest: 0, recovery_hash: null });
    expect(upgraded.prepare('SELECT description FROM entries').all()).toEqual([{ description: 'chai' }]);
    upgraded.close();
    rmSync(dir, { recursive: true });
  });

});
describe('ending sessions', () => {
  const status = async (p: ReturnType<typeof phone>) => {
    try {
      await p.sync();
      return 'in';
    } catch (error) {
      return error instanceof ApiError && error.status === 401 ? 'out' : 'error';
    }
  };

  it('a new recovery code signs out the guest\'s other phones, not this one', async () => {
    const a = phone();
    await a.guest('Asha');
    const first = await a.code();
    const b = phone();
    await b.recover(first);
    expect(await status(a)).toBe('in');
    await b.code();
    expect(await status(a)).toBe('out');
    expect(await status(b)).toBe('in');
  });

  it('logout-all signs out every phone', async () => {
    const a = phone();
    await a.login('asha');
    const b = phone();
    await b.login('asha');
    await a.send('POST', '/auth/logout-all', {});
    expect(await status(a)).toBe('out');
    expect(await status(b)).toBe('out');
  });

  it('logout-all leaves other accounts alone', async () => {
    const a = phone();
    await a.login('asha');
    const c = phone();
    await c.login('ravi');
    await a.send('POST', '/auth/logout-all', {});
    expect(await status(c)).toBe('in');
  });
});

describe('session upkeep', () => {
  it('purgeExpiredSessions removes only the ended ones', async () => {
    const a = phone();
    await a.login('asha');
    db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES ('old', 1, 0, 1, 0)").run();
    expect(purgeExpiredSessions(db, Date.now())).toBe(1);
    expect(count('sessions')).toBe(1);
  });

  it('linking Google twice at once leaves the first account in place', async () => {
    const a = phone();
    await a.guest('Asha');
    const link = (who: string) => a.send('POST', '/auth/link-google', { credential: who });
    const results = await Promise.allSettled([link('one'), link('two')]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(count('users')).toBe(1);
  });
});

describe('abandoned guests and headers', () => {
  const week = 8 * 24 * 3_600_000;

  it('removes only old guests with no way back and no entries', async () => {
    const empty = phone();
    await empty.guest('Empty');
    const withData = phone();
    await withData.guest('Data');
    await withData.store.addEntry(chai);
    await withData.sync();
    const withCode = phone();
    await withCode.guest('Code');
    await withCode.code();
    db.prepare('DELETE FROM sessions').run();
    expect(purgeAbandonedGuests(db, Date.now())).toBe(0);
    expect(purgeAbandonedGuests(db, Date.now() + week)).toBe(1);
    expect(count('users')).toBe(2);
  });

  it('keeps a guest who still has a session', async () => {
    const a = phone();
    await a.guest('Asha');
    expect(purgeAbandonedGuests(db, Date.now() + week)).toBe(0);
  });

  it('marks API replies as not to be kept or sniffed', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
  });
});

// The server and the app's own store and sync code, together, with a stand-in for Google.

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError, type Send } from '../src/lib/api';
import { signIn } from '../src/lib/session';
import { createStore } from '../src/lib/store/store';
import { syncOnce } from '../src/lib/sync';
import { buildApp } from './app';
import { openDb, type Db } from './db';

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
  return { store, send, login: (who: string, replace = () => true) => signIn(store, send, who, replace), sync: () => syncOnce(store, send) };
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

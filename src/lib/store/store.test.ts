import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore, type Store } from './store';

let n = 0;
let clock = 1000;
let name = '';
let store: Store;

beforeEach(() => {
  name = `test-${++n}`;
  clock = 1000;
  store = createStore({ name, now: () => clock++ });
});

const chai = { type: 'expense', amountPaise: 12000, description: 'chai', source: 'quick' } as const;

describe('store', () => {
  it('saves an entry in the default book and lists newest first', async () => {
    const first = await store.addEntry(chai);
    await store.addEntry({ ...chai, description: 'milk' });
    const list = await store.listEntries();
    expect(list.map((e) => e.description)).toEqual(['milk', 'chai']);
    expect(first.bookId).toBe(await store.defaultBookId());
  });

  it('makes only one default book when asked twice at once', async () => {
    const [a, b] = await Promise.all([store.defaultBookId(), store.defaultBookId()]);
    expect(a).toBe(b);
    expect(await store.listOutbox()).toHaveLength(1);
  });

  it('keeps data for the next visit', async () => {
    await store.addEntry(chai);
    expect(await createStore({ name }).listEntries()).toHaveLength(1);
  });

  it('hides a deleted entry but keeps one outbox row for it', async () => {
    const entry = await store.addEntry(chai);
    await store.deleteEntry(entry.clientId);
    expect(await store.listEntries()).toEqual([]);
    const rows = (await store.listOutbox()).filter((r) => r.table === 'entries');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.changedAt).toBeGreaterThan(entry.updatedAt);
  });

  it('tells subscribers about changes', async () => {
    const fn = vi.fn();
    const stop = store.subscribe(fn);
    await store.addEntry(chai);
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
    await store.addEntry(chai);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('store: editing, word memory and books', () => {
  it('edits an entry, and later entries get the tag it was given', async () => {
    const first = await store.addEntry(chai);
    await store.updateEntry(first.clientId, { tags: ['food'], amountPaise: 1500 });
    const next = await store.addEntry(chai);
    expect(next.tags).toEqual(['food']);
    const list = await store.listEntries();
    expect(list.find((e) => e.clientId === first.clientId)).toMatchObject({ amountPaise: 1500, tags: ['food'] });
  });

  it('restores a deleted entry', async () => {
    const entry = await store.addEntry(chai);
    await store.deleteEntry(entry.clientId);
    await store.restoreEntry(entry.clientId);
    expect(await store.listEntries()).toHaveLength(1);
  });

  it('deletes a book with its entries, but not the quick-add book', async () => {
    const trip = await store.addBook('Trip');
    const entry = await store.addEntry(chai);
    await store.updateEntry(entry.clientId, { bookId: trip });
    expect(await store.deleteBook(trip)).toBe(true);
    expect(await store.listEntries()).toEqual([]);
    expect((await store.listBooks()).map((b) => b.name)).toEqual(['Personal']);
  });

  it('folds its own default book into the account’s', async () => {
    await store.addEntry(chai);
    await store.adoptDefaultBook('account-book');
    expect((await store.listEntries())[0]!.bookId).toBe('account-book');
    expect((await store.listOutbox()).map((r) => r.table)).toEqual(['entries']);
  });
});

describe('store: recently deleted', () => {
  const DAY = 86_400_000;

  it('deletes any book, quick add’s too, and picks another to save into', async () => {
    const personal = await store.defaultBookId();
    const trip = await store.addBook('Trip');
    expect(await store.deleteBook(personal)).toBe(true);
    expect(await store.defaultBookId()).toBe(trip);
    expect((await store.listBooks()).map((b) => b.name)).toEqual(['Trip']);
  });

  it('makes a new Personal when the only book is deleted', async () => {
    const only = await store.defaultBookId();
    await store.deleteBook(only);
    const books = await store.listBooks();
    expect(books.map((b) => b.name)).toEqual(['Personal']);
    expect(books[0]!.clientId).not.toBe(only);
  });

  it('restores a book with the entries that went with it, but not ones deleted earlier', async () => {
    const trip = await store.addBook('Trip');
    const a = await store.addEntry(chai);
    const b = await store.addEntry({ ...chai, description: 'milk' });
    await store.updateEntry(a.clientId, { bookId: trip });
    await store.updateEntry(b.clientId, { bookId: trip });
    await store.deleteEntry(b.clientId);
    await store.deleteBook(trip);
    const deleted = await store.listDeleted();
    expect(deleted.books.map((x) => [x.name, x.entries])).toEqual([['Trip', 1]]);
    expect(deleted.entries).toEqual([]);
    expect(await store.restoreBook(trip)).toBe(true);
    expect((await store.listEntries()).map((e) => e.description)).toEqual(['chai']);
  });

  it('lists an entry deleted on its own, and brings it back', async () => {
    const e = await store.addEntry(chai);
    await store.deleteEntry(e.clientId);
    expect((await store.listDeleted()).entries.map((x) => x.clientId)).toEqual([e.clientId]);
    await store.restoreEntry(e.clientId);
    expect((await store.listDeleted()).entries).toEqual([]);
  });

  it('forgets what was deleted over 30 days ago, but not what has not been sent yet', async () => {
    let at = 1000;
    const s = createStore({ name: `${name}-purge`, now: () => at });
    const old = await s.addEntry(chai);
    const waiting = await s.addEntry({ ...chai, description: 'unsent' });
    await s.deleteEntry(old.clientId);
    await s.deleteEntry(waiting.clientId);
    // The server has taken the first delete only.
    const rows = (await s.listOutbox()).filter((r) => r.id === old.clientId);
    await s.sent(rows);
    at += 31 * DAY;
    expect((await s.listDeleted()).entries).toEqual([]);
    expect(await s.purgeExpired()).toBe(1);
    expect((await s.listOutbox()).map((r) => r.id)).toContain(waiting.clientId);
  });

  it('deletes for good now: what is sent goes at once', async () => {
    const s = createStore({ name: `${name}-forever`, now: () => 1000 });
    const b = await s.addEntry(chai);
    const trip = await s.addBook('Trip');
    await s.setDefaultBook(trip);
    await s.addEntry(chai);
    await s.deleteEntry(b.clientId);
    await s.deleteBook(trip);
    expect((await s.listDeleted()).books).toHaveLength(1);
    expect((await s.listDeleted()).entries).toHaveLength(1);
    await s.sent(await s.listOutbox());
    await s.deleteForever('book', trip);
    expect((await s.listDeleted()).books).toEqual([]);
    await s.deleteForever('entry', b.clientId);
    expect((await s.listDeleted()).entries).toEqual([]);
    expect(await s.purgeExpired()).toBe(0);
  });
});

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
    const personal = await store.defaultBookId();
    const trip = await store.addBook('Trip');
    const entry = await store.addEntry(chai);
    await store.updateEntry(entry.clientId, { bookId: trip });
    expect(await store.deleteBook(personal)).toBe(false);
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

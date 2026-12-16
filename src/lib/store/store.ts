// Everything the phone keeps, in IndexedDB. Screens read and write here and never wait for a server.
//
// Each change is written together with an outbox row in one transaction, so sync (later) can't miss one. The outbox
// is keyed by record, so a record changed twice is sent once, in its newest state.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { EntryType } from '../quickAdd/parse';
import { newId } from './id';

export interface Book {
  clientId: string;
  name: string;
  updatedAt: number;
  deletedAt: number | null;
}

export interface Entry {
  clientId: string;
  bookId: string;
  type: EntryType;
  amountPaise: number;
  occurredAt: number;
  description: string;
  tags: string[];
  source: 'quick' | 'chip';
  updatedAt: number;
  deletedAt: number | null;
}

export type NewEntry = Pick<Entry, 'type' | 'amountPaise' | 'description' | 'source'>;

export interface OutboxRow {
  key: string;
  table: 'books' | 'entries';
  id: string;
  changedAt: number;
}

interface Schema extends DBSchema {
  books: { key: string; value: Book };
  entries: { key: string; value: Entry; indexes: { occurredAt: number } };
  wordRules: { key: string; value: { word: string; tags: string[]; uses: number; updatedAt: number } };
  outbox: { key: string; value: OutboxRow };
  meta: { key: string; value: string };
}

const DEFAULT_BOOK = 'defaultBookId';

const outboxRow = (table: OutboxRow['table'], id: string, changedAt: number): OutboxRow => ({
  key: `${table}:${id}`,
  table,
  id,
  changedAt,
});

export const createStore = ({ name = 'flow-book', now = Date.now }: { name?: string; now?: () => number } = {}) => {
  let opening: Promise<IDBPDatabase<Schema>> | null = null;
  const db = () =>
    (opening ??= openDB<Schema>(name, 1, {
      upgrade(d) {
        d.createObjectStore('books', { keyPath: 'clientId' });
        d.createObjectStore('entries', { keyPath: 'clientId' }).createIndex('occurredAt', 'occurredAt');
        d.createObjectStore('wordRules', { keyPath: 'word' });
        d.createObjectStore('outbox', { keyPath: 'key' });
        d.createObjectStore('meta');
      },
    }));

  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach((fn) => fn());

  /** The book new entries go into. Made on first use; one transaction, so two calls can't make two books. */
  const defaultBookId = async (): Promise<string> => {
    const tx = (await db()).transaction(['meta', 'books', 'outbox'], 'readwrite');
    let id = await tx.objectStore('meta').get(DEFAULT_BOOK);
    if (!id) {
      id = newId();
      const at = now();
      await Promise.all([
        tx.objectStore('books').put({ clientId: id, name: 'Personal', updatedAt: at, deletedAt: null }),
        tx.objectStore('meta').put(id, DEFAULT_BOOK),
        tx.objectStore('outbox').put(outboxRow('books', id, at)),
      ]);
    }
    await tx.done;
    return id;
  };

  const putEntry = async (entry: Entry) => {
    const tx = (await db()).transaction(['entries', 'outbox'], 'readwrite');
    await Promise.all([
      tx.objectStore('entries').put(entry),
      tx.objectStore('outbox').put(outboxRow('entries', entry.clientId, entry.updatedAt)),
      tx.done,
    ]);
    changed();
  };

  return {
    defaultBookId,

    async addEntry(input: NewEntry): Promise<Entry> {
      const bookId = await defaultBookId();
      const at = now();
      const entry: Entry = { ...input, clientId: newId(), bookId, occurredAt: at, tags: [], updatedAt: at, deletedAt: null };
      await putEntry(entry);
      return entry;
    },

    /** Kept with a deletedAt mark, so the delete can sync too. */
    async deleteEntry(clientId: string): Promise<void> {
      const entry = await (await db()).get('entries', clientId);
      if (!entry || entry.deletedAt !== null) return;
      const at = now();
      await putEntry({ ...entry, deletedAt: at, updatedAt: at });
    },

    /** Newest first, without deleted ones. */
    async listEntries(): Promise<Entry[]> {
      const all = await (await db()).getAllFromIndex('entries', 'occurredAt');
      return all.filter((e) => e.deletedAt === null).reverse();
    },

    async listOutbox(): Promise<OutboxRow[]> {
      return (await db()).getAll('outbox');
    },

    subscribe(fn: () => void): () => void {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
};

export type Store = ReturnType<typeof createStore>;

export const store = createStore();

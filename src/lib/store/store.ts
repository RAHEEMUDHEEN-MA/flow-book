// Everything the phone keeps, in IndexedDB. Screens read and write here and never wait for a server.
//
// Each change is written together with an outbox row in one transaction, so sync can't miss one. The outbox is keyed
// by record, so a record changed twice is sent once, in its newest state.

import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction, type StoreNames } from 'idb';
import type { EntryType } from '../quickAdd/parse';
import { learn, suggestTags, type WordRule } from '../wordMemory';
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
  note: string;
  tags: string[];
  source: 'quick' | 'chip';
  updatedAt: number;
  deletedAt: number | null;
}

export type NewEntry = Pick<Entry, 'type' | 'amountPaise' | 'description' | 'source'>;
export type EntryPatch = Partial<Pick<Entry, 'type' | 'amountPaise' | 'description' | 'note' | 'tags' | 'occurredAt' | 'bookId'>>;

export type SyncTable = 'books' | 'entries' | 'wordRules';

export interface OutboxRow {
  key: string;
  table: SyncTable;
  id: string;
  changedAt: number;
}

export interface Changes {
  books: Book[];
  entries: Entry[];
  wordRules: WordRule[];
}

interface Schema extends DBSchema {
  books: { key: string; value: Book };
  entries: { key: string; value: Entry; indexes: { occurredAt: number } };
  wordRules: { key: string; value: WordRule };
  outbox: { key: string; value: OutboxRow };
  meta: { key: string; value: string };
}

const DEFAULT_BOOK = 'defaultBookId';
const ALL: StoreNames<Schema>[] = ['books', 'entries', 'wordRules', 'outbox', 'meta'];

const outboxRow = (table: SyncTable, id: string, changedAt: number): OutboxRow => ({ key: `${table}:${id}`, table, id, changedAt });

type Tx = IDBPTransaction<Schema, StoreNames<Schema>[], 'readwrite'>;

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

  const listeners = new Set<(local: boolean) => void>();
  /** `local`: made on this phone (so there is something to send), not received from the server. */
  const changed = (local = true) => listeners.forEach((fn) => fn(local));

  const write = async <T>(run: (tx: Tx) => Promise<T>): Promise<T> => {
    const tx = (await db()).transaction(ALL, 'readwrite') as unknown as Tx;
    const result = await run(tx);
    await tx.done;
    return result;
  };

  const rulesMap = async (tx: Tx) => new Map((await tx.objectStore('wordRules').getAll()).map((r) => [(r as WordRule).word, r as WordRule]));

  const putEntry = async (tx: Tx, entry: Entry) => {
    await tx.objectStore('entries').put(entry);
    await tx.objectStore('outbox').put(outboxRow('entries', entry.clientId, entry.updatedAt));
  };

  const putBook = async (tx: Tx, book: Book) => {
    await tx.objectStore('books').put(book);
    await tx.objectStore('outbox').put(outboxRow('books', book.clientId, book.updatedAt));
  };

  /** The book new entries go into. Made on first use; one transaction, so two calls can't make two books. */
  const ensureDefaultBook = async (tx: Tx): Promise<string> => {
    const saved = (await tx.objectStore('meta').get(DEFAULT_BOOK)) as string | undefined;
    if (saved) {
      const book = (await tx.objectStore('books').get(saved)) as Book | undefined;
      // A book received from another phone may arrive after the account's default ID does.
      if (!book || book.deletedAt === null) return saved;
    }
    const others = ((await tx.objectStore('books').getAll()) as Book[]).filter((b) => b.deletedAt === null);
    const id = others[0]?.clientId ?? newId();
    if (!others.length) await putBook(tx, { clientId: id, name: 'Personal', updatedAt: now(), deletedAt: null });
    await tx.objectStore('meta').put(id, DEFAULT_BOOK);
    return id;
  };

  return {
    defaultBookId: () => write(ensureDefaultBook),

    async setDefaultBook(id: string): Promise<void> {
      await (await db()).put('meta', id, DEFAULT_BOOK);
      changed();
    },

    async addEntry(input: NewEntry): Promise<Entry> {
      const entry = await write(async (tx) => {
        const bookId = await ensureDefaultBook(tx);
        const at = now();
        const tags = suggestTags(input.description, await rulesMap(tx));
        const made: Entry = { ...input, clientId: newId(), bookId, occurredAt: at, note: '', tags, updatedAt: at, deletedAt: null };
        await putEntry(tx, made);
        return made;
      });
      changed();
      return entry;
    },

    /** Saves an edit. Tags changed here are what the word memory learns from. */
    async updateEntry(clientId: string, patch: EntryPatch): Promise<void> {
      await write(async (tx) => {
        const old = (await tx.objectStore('entries').get(clientId)) as Entry | undefined;
        if (!old) return;
        const at = now();
        const entry: Entry = { ...old, ...patch, updatedAt: at };
        await putEntry(tx, entry);
        if (patch.tags && patch.tags.join(' ') !== old.tags.join(' ')) {
          for (const rule of learn(entry.description, entry.tags, await rulesMap(tx), at)) {
            await tx.objectStore('wordRules').put(rule);
            await tx.objectStore('outbox').put(outboxRow('wordRules', rule.word, at));
          }
        }
      });
      changed();
    },

    /** Kept with a deletedAt mark, so the delete can sync too. */
    async deleteEntry(clientId: string): Promise<void> {
      await write(async (tx) => {
        const entry = (await tx.objectStore('entries').get(clientId)) as Entry | undefined;
        if (!entry || entry.deletedAt !== null) return;
        const at = now();
        await putEntry(tx, { ...entry, deletedAt: at, updatedAt: at });
      });
      changed();
    },

    async restoreEntry(clientId: string): Promise<void> {
      await write(async (tx) => {
        const entry = (await tx.objectStore('entries').get(clientId)) as Entry | undefined;
        if (entry) await putEntry(tx, { ...entry, deletedAt: null, updatedAt: now() });
      });
      changed();
    },

    /** Newest first, without deleted ones. */
    async listEntries(): Promise<Entry[]> {
      const all = await (await db()).getAllFromIndex('entries', 'occurredAt');
      return all.filter((e) => e.deletedAt === null).reverse();
    },

    async listBooks(): Promise<Book[]> {
      const all = await (await db()).getAll('books');
      return all.filter((b) => b.deletedAt === null).sort((a, b) => a.name.localeCompare(b.name));
    },

    async addBook(bookName: string): Promise<string> {
      const id = newId();
      await write((tx) => putBook(tx, { clientId: id, name: bookName, updatedAt: now(), deletedAt: null }));
      changed();
      return id;
    },

    async renameBook(clientId: string, bookName: string): Promise<void> {
      await write(async (tx) => {
        const book = (await tx.objectStore('books').get(clientId)) as Book | undefined;
        if (book) await putBook(tx, { ...book, name: bookName, updatedAt: now() });
      });
      changed();
    },

    /** Deletes a book with its entries. The book for quick add can't be deleted. */
    async deleteBook(clientId: string): Promise<boolean> {
      const done = await write(async (tx) => {
        const book = (await tx.objectStore('books').get(clientId)) as Book | undefined;
        if (!book || clientId === (await ensureDefaultBook(tx))) return false;
        const at = now();
        await putBook(tx, { ...book, deletedAt: at, updatedAt: at });
        for (const e of (await tx.objectStore('entries').getAll()) as Entry[]) {
          if (e.bookId === clientId && e.deletedAt === null) await putEntry(tx, { ...e, deletedAt: at, updatedAt: at });
        }
        return true;
      });
      changed();
      return done;
    },

    async listOutbox(): Promise<OutboxRow[]> {
      return (await db()).getAll('outbox');
    },

    /** The next changes to send, oldest first. */
    async outgoing(limit: number): Promise<{ rows: OutboxRow[]; changes: Changes }> {
      const d = await db();
      // Books first, so a book never arrives after the entries in it.
      const order: SyncTable[] = ['books', 'wordRules', 'entries'];
      const rows = (await d.getAll('outbox'))
        .sort((a, b) => order.indexOf(a.table) - order.indexOf(b.table) || a.changedAt - b.changedAt)
        .slice(0, limit);
      const changes: Changes = { books: [], entries: [], wordRules: [] };
      for (const row of rows) {
        const record = await d.get(row.table, row.id);
        if (record) (changes[row.table] as unknown[]).push(record);
      }
      return { rows, changes };
    },

    /** Drops the rows the server has taken, unless the record changed again while they were on the way. */
    async sent(rows: OutboxRow[]): Promise<void> {
      await write(async (tx) => {
        for (const row of rows) {
          const current = (await tx.objectStore('outbox').get(row.key)) as OutboxRow | undefined;
          if (current && current.changedAt === row.changedAt) await tx.objectStore('outbox').delete(row.key);
        }
      });
    },

    /** Takes the server's rows. A newer change still waiting to be sent is kept. */
    async receive(changes: Changes): Promise<void> {
      if (!changes.books.length && !changes.entries.length && !changes.wordRules.length) return;
      await write(async (tx) => {
        for (const table of ['books', 'entries', 'wordRules'] as const) {
          for (const record of changes[table]) {
            const id = 'word' in record ? record.word : record.clientId;
            const waiting = (await tx.objectStore('outbox').get(`${table}:${id}`)) as OutboxRow | undefined;
            if (waiting && waiting.changedAt > record.updatedAt) continue;
            await tx.objectStore(table).put(record);
            await tx.objectStore('outbox').delete(`${table}:${id}`);
          }
        }
      });
      changed(false);
    },

    /**
     * Signing in on a second phone: the account already has a default book, so this phone's own default book is
     * folded into it instead of becoming a second "Personal".
     */
    async adoptDefaultBook(accountBookId: string): Promise<void> {
      await write(async (tx) => {
        const mine = (await tx.objectStore('meta').get(DEFAULT_BOOK)) as string | undefined;
        if (mine && mine !== accountBookId) {
          for (const e of (await tx.objectStore('entries').getAll()) as Entry[]) {
            if (e.bookId === mine) await putEntry(tx, { ...e, bookId: accountBookId, updatedAt: now() });
          }
          await tx.objectStore('books').delete(mine);
          await tx.objectStore('outbox').delete(`books:${mine}`);
        }
        await tx.objectStore('meta').put(accountBookId, DEFAULT_BOOK);
      });
      changed();
    },

    async getMeta(key: string): Promise<string | undefined> {
      return (await db()).get('meta', key);
    },

    async setMeta(key: string, value: string): Promise<void> {
      await (await db()).put('meta', value, key);
    },

    /** Signing out: nothing stays on the phone. */
    async clear(): Promise<void> {
      await write(async (tx) => {
        for (const table of ALL) await tx.objectStore(table).clear();
      });
      changed(false);
    },

    subscribe(fn: (local: boolean) => void): () => void {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
};

export type Store = ReturnType<typeof createStore>;

export const store = createStore();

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

/** How long a deleted book or entry can still be got back. */
export const KEEP_DAYS = 30;
const KEEP_MS = KEEP_DAYS * 86_400_000;

/** Whole days a deleted item has left, at least 1 while it can still be restored. */
export const daysLeft = (deletedAt: number, at: number): number => Math.max(1, Math.ceil((deletedAt + KEEP_MS - at) / 86_400_000));

export interface DeletedBook extends Book {
  /** Entries that went with it, and come back with it. */
  entries: number;
}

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

    /**
     * Deletes a book with its entries, all with one mark, so restoring the book brings back exactly those. Any book can
     * go, quick add's too: the next one is picked (or a new Personal made) at once, so there is always somewhere to save.
     */
    async deleteBook(clientId: string): Promise<boolean> {
      const done = await write(async (tx) => {
        const book = (await tx.objectStore('books').get(clientId)) as Book | undefined;
        if (!book || book.deletedAt !== null) return false;
        const at = now();
        await putBook(tx, { ...book, deletedAt: at, updatedAt: at });
        for (const e of (await tx.objectStore('entries').getAll()) as Entry[]) {
          if (e.bookId === clientId && e.deletedAt === null) await putEntry(tx, { ...e, deletedAt: at, updatedAt: at });
        }
        await ensureDefaultBook(tx);
        return true;
      });
      changed();
      return done;
    },

    /** Brings back a deleted book and the entries that were deleted with it (not ones deleted earlier on their own). */
    async restoreBook(clientId: string): Promise<boolean> {
      const done = await write(async (tx) => {
        const book = (await tx.objectStore('books').get(clientId)) as Book | undefined;
        if (!book || book.deletedAt === null) return false;
        const at = now();
        for (const e of (await tx.objectStore('entries').getAll()) as Entry[]) {
          if (e.bookId === clientId && e.deletedAt === book.deletedAt) await putEntry(tx, { ...e, deletedAt: null, updatedAt: at });
        }
        await putBook(tx, { ...book, deletedAt: null, updatedAt: at });
        return true;
      });
      changed();
      return done;
    },

    /**
     * What can still be got back: books deleted in the last 30 days, and entries deleted on their own in that time
     * (from books that are still here; the rest are inside their deleted book). Newest deletion first.
     */
    async listDeleted(): Promise<{ books: DeletedBook[]; entries: Entry[] }> {
      const d = await db();
      const [books, entries] = await Promise.all([d.getAll('books'), d.getAll('entries')]);
      const at = now();
      const fresh = (x: { deletedAt: number | null }): x is { deletedAt: number } => x.deletedAt !== null && at - x.deletedAt < KEEP_MS;
      const activeBooks = new Set(books.filter((b) => b.deletedAt === null).map((b) => b.clientId));
      return {
        books: books
          .filter(fresh)
          .map((b) => ({ ...b, entries: entries.filter((e) => e.bookId === b.clientId && e.deletedAt === b.deletedAt).length }))
          .sort((a, b) => b.deletedAt! - a.deletedAt!),
        entries: entries.filter((e) => fresh(e) && activeBooks.has(e.bookId)).sort((a, b) => b.deletedAt! - a.deletedAt!),
      };
    },

    /**
     * Ends the wait for one deleted book (with the entries deleted along with it) or entry: it counts as expired, so it
     * leaves Recently deleted now, and is removed from the phone as soon as its delete has reached the server.
     */
    async deleteForever(kind: 'book' | 'entry', clientId: string): Promise<void> {
      await write(async (tx) => {
        const expired = now() - KEEP_MS - 1;
        if (kind === 'entry') {
          const e = (await tx.objectStore('entries').get(clientId)) as Entry | undefined;
          if (e && e.deletedAt !== null) await tx.objectStore('entries').put({ ...e, deletedAt: expired });
          return;
        }
        const book = (await tx.objectStore('books').get(clientId)) as Book | undefined;
        if (!book || book.deletedAt === null) return;
        for (const e of (await tx.objectStore('entries').getAll()) as Entry[]) {
          if (e.bookId === clientId && e.deletedAt === book.deletedAt) await tx.objectStore('entries').put({ ...e, deletedAt: expired });
        }
        await tx.objectStore('books').put({ ...book, deletedAt: expired });
      });
      await this.purgeExpired();
      changed();
    },

    /**
     * Removes for good what was deleted more than 30 days ago. A record whose delete has not reached the server yet is
     * kept, so the server never keeps a copy that this phone has forgotten about.
     */
    async purgeExpired(): Promise<number> {
      return write(async (tx) => {
        const at = now();
        const waiting = new Set(((await tx.objectStore('outbox').getAll()) as OutboxRow[]).map((r) => r.key));
        let gone = 0;
        for (const table of ['entries', 'books'] as const) {
          for (const r of (await tx.objectStore(table).getAll()) as Array<Book | Entry>) {
            if (r.deletedAt === null || at - r.deletedAt < KEEP_MS || waiting.has(`${table}:${r.clientId}`)) continue;
            await tx.objectStore(table).delete(r.clientId);
            gone += 1;
          }
        }
        return gone;
      });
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

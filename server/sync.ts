// Takes a phone's changes and returns everything that changed since it last asked. Every query is scoped by the
// user ID of the session; nothing from the request can name another user.

import type { Book, Changes, Entry } from '../src/lib/store/store';
import type { WordRule } from '../src/lib/wordMemory';
import type { Db } from './db';

type Row = Record<string, unknown>;

interface Table<T> {
  name: 'books' | 'entries' | 'word_rules';
  key: 'client_id' | 'word';
  toRow: (record: T) => Row;
  toRecord: (row: Row) => T;
}

const books: Table<Book> = {
  name: 'books',
  key: 'client_id',
  toRow: (b) => ({ client_id: b.clientId, name: b.name, updated_at: b.updatedAt, deleted_at: b.deletedAt }),
  toRecord: (r) => ({ clientId: r.client_id, name: r.name, updatedAt: r.updated_at, deletedAt: r.deleted_at }) as Book,
};

const entries: Table<Entry> = {
  name: 'entries',
  key: 'client_id',
  toRow: (e) => ({
    client_id: e.clientId,
    book_id: e.bookId,
    type: e.type,
    amount_paise: e.amountPaise,
    occurred_at: e.occurredAt,
    description: e.description,
    note: e.note,
    tags: JSON.stringify(e.tags),
    source: e.source,
    updated_at: e.updatedAt,
    deleted_at: e.deletedAt,
  }),
  toRecord: (r) =>
    ({
      clientId: r.client_id,
      bookId: r.book_id,
      type: r.type,
      amountPaise: r.amount_paise,
      occurredAt: r.occurred_at,
      description: r.description,
      note: r.note,
      tags: JSON.parse(r.tags as string),
      source: r.source,
      updatedAt: r.updated_at,
      deletedAt: r.deleted_at,
    }) as Entry,
};

const wordRules: Table<WordRule> = {
  name: 'word_rules',
  key: 'word',
  toRow: (w) => ({ word: w.word, tags: JSON.stringify(w.tags), uses: w.uses, updated_at: w.updatedAt }),
  toRecord: (r) => ({ word: r.word, tags: JSON.parse(r.tags as string), uses: r.uses, updatedAt: r.updated_at }) as WordRule,
};

export const sync = (db: Db, userId: number, since: number, changes: Changes, now: number) =>
  db.transaction(() => {
    let seq = (db.prepare('SELECT seq FROM users WHERE id = ?').get(userId) as { seq: number }).seq;

    const apply = <T extends { updatedAt: number }>(table: Table<T>, records: T[]): T[] => {
      const find = db.prepare(`SELECT * FROM ${table.name} WHERE user_id = ? AND ${table.key} = ?`);
      const newer: Row[] = [];
      for (const record of records) {
        // A phone with a clock ahead must not win every later conflict.
        const row = table.toRow({ ...record, updatedAt: Math.min(record.updatedAt, now) });
        const old = find.get(userId, row[table.key]) as Row | undefined;
        if (old && (old.updated_at as number) > (row.updated_at as number)) {
          newer.push(old);
          continue;
        }
        const columns = Object.keys(row);
        db.prepare(
          `INSERT INTO ${table.name} (user_id, seq, ${columns.join(', ')})
           VALUES (@user_id, @seq, ${columns.map((c) => `@${c}`).join(', ')})
           ON CONFLICT (user_id, ${table.key}) DO UPDATE SET ${['seq', ...columns].map((c) => `${c} = excluded.${c}`).join(', ')}`,
        ).run({ ...row, user_id: userId, seq: ++seq });
      }
      // What changed since `since`, plus rows where the phone's copy lost.
      const changed = db.prepare(`SELECT * FROM ${table.name} WHERE user_id = ? AND seq > ? ORDER BY seq`).all(userId, since) as Row[];
      const sent = new Set(changed.map((r) => r[table.key]));
      return [...changed, ...newer.filter((r) => !sent.has(r[table.key]))].map(table.toRecord);
    };

    const result = {
      books: apply(books, changes.books),
      entries: apply(entries, changes.entries),
      wordRules: apply(wordRules, changes.wordRules),
    };
    db.prepare('UPDATE users SET seq = ? WHERE id = ?').run(seq, userId);
    return { seq, ...result };
  })();

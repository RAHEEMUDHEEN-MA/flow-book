// Entries grouped by India day. Tapping one opens it for editing; deleting offers Undo.

import { useMemo, useState, type ReactElement } from 'react';
import { dayKey, dayLabel, timeLabel } from '../lib/day';
import { label, signed } from '../lib/entryText';
import { formatPaise } from '../lib/money';
import { store, type Book, type Entry } from '../lib/store/store';
import { EntrySheet } from './EntrySheet';
import { showToast } from '../app/toast';

const SHOWN = 100;

const byDay = (entries: Entry[]) => {
  const days: Array<{ key: string; at: number; spent: number; rows: Entry[] }> = [];
  for (const e of entries) {
    const key = dayKey(e.occurredAt);
    let day = days[days.length - 1];
    if (day?.key !== key) days.push((day = { key, at: e.occurredAt, spent: 0, rows: [] }));
    day.rows.push(e);
    if (e.type === 'expense') day.spent += e.amountPaise;
  }
  return days;
};

export function EntryList({ entries, books, allEntries }: { entries: Entry[]; books: Book[]; allEntries: Entry[] }): ReactElement {
  const [open, setOpen] = useState<Entry | null>(null);
  const [limit, setLimit] = useState(SHOWN);
  const days = useMemo(() => byDay(entries.slice(0, limit)), [entries, limit]);
  const knownTags = useMemo(() => [...new Set(allEntries.flatMap((e) => e.tags))].slice(0, 12), [allEntries]);
  const bookName = books.length > 1 ? new Map(books.map((b) => [b.clientId, b.name])) : null;
  const now = Date.now();

  return (
    <>
      {days.map((day) => (
        <section key={day.key}>
          <div className="section-label">
            <span>{dayLabel(day.at, now)}</span>
            {day.spent > 0 && <span className="num">{formatPaise(day.spent)}</span>}
          </div>
          <div className="card list">
            {day.rows.map((e) => (
              <button key={e.clientId} className="list-item" onClick={() => setOpen(e)}>
                <span className="grow">
                  <span className="name">{label(e)}</span>
                  <span className="tiny faint">
                    {[timeLabel(e.occurredAt), bookName?.get(e.bookId), ...e.tags.map((t) => `#${t}`)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className={`strong num ${e.type === 'income' ? 'income' : ''}`}>{signed(e)}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {entries.length > limit && (
        <button className="btn ghost block" onClick={() => setLimit(limit + SHOWN)}>
          Show older
        </button>
      )}
      {open && (
        <EntrySheet
          entry={open}
          books={books}
          knownTags={knownTags}
          onClose={() => setOpen(null)}
          onDelete={() => {
            void store.deleteEntry(open.clientId);
            showToast(`Deleted ${signed(open)} ${open.description}`, () => void store.restoreEntry(open.clientId));
            setOpen(null);
          }}
        />
      )}
    </>
  );
}

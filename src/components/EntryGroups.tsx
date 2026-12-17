// Entries grouped by India day, newest first: a heading with the day's total, then rows with a category icon. Tapping
// a row opens it. Long histories show a page at a time, so the list never swells.

import { useMemo, useState, type ReactElement, type RefObject } from 'react';
import { categoryOf } from '../lib/category';
import { dayKey, dayLabel, timeLabel } from '../lib/day';
import { label, signed } from '../lib/entryText';
import { formatPaise } from '../lib/money';
import type { Entry } from '../lib/store/store';
import { CategoryIcon } from './CategoryIcon';
import { Button } from './ui/Button';
import { DayTotal } from './ui/DayTotal';
import { EntryRow } from './ui/EntryRow';

const PAGE = 100;

interface Day {
  key: string;
  at: number;
  spent: number;
  income: number;
  rows: Entry[];
}

const byDay = (entries: Entry[]): Day[] => {
  const days: Day[] = [];
  for (const e of entries) {
    const key = dayKey(e.occurredAt);
    let day = days[days.length - 1];
    if (day?.key !== key) days.push((day = { key, at: e.occurredAt, spent: 0, income: 0, rows: [] }));
    day.rows.push(e);
    if (e.type === 'expense') day.spent += e.amountPaise;
    else day.income += e.amountPaise;
  }
  return days;
};

export function EntryGroups({
  entries,
  bookName,
  fresh = null,
  onOpen,
  onUndo,
  onDelete,
  firstList,
}: {
  /** Newest first. */
  entries: Entry[];
  /** Book names by id, when there is more than one book to tell apart. */
  bookName: Map<string, string> | null;
  /** The entry just saved: it gets Undo and arrives with a short slide. */
  fresh?: string | null;
  onOpen: (entry: Entry) => void;
  onUndo?: (id: string) => void;
  /** Swiping a row left asks for this. */
  onDelete?: (entry: Entry) => void;
  /** The first day's list, for the rows' slide when others come or go. */
  firstList?: RefObject<HTMLUListElement>;
}): ReactElement {
  const [limit, setLimit] = useState(PAGE);
  const days = useMemo(() => byDay(entries.slice(0, limit)), [entries, limit]);
  const now = Date.now();
  return (
    <>
      {days.map((day, i) => (
        <section key={day.key}>
          <DayTotal label={dayLabel(day.at, now)} spent={day.spent > 0 ? formatPaise(day.spent) : null} income={day.income > 0 ? formatPaise(day.income) : undefined} />
          <ul className="ui-rows" ref={i === 0 ? firstList : undefined}>
            {day.rows.map((e) => (
              <EntryRow
                key={e.clientId}
                rowKey={e.clientId}
                icon={<CategoryIcon category={categoryOf(e)} />}
                title={label(e)}
                meta={[timeLabel(e.occurredAt), bookName?.get(e.bookId), ...e.tags.map((t) => `#${t}`)].filter(Boolean).join(' · ')}
                amount={signed(e)}
                income={e.type === 'income'}
                arriving={e.clientId === fresh}
                onOpen={() => onOpen(e)}
                onEdit={() => onOpen(e)}
                onDelete={onDelete && (() => onDelete(e))}
                onUndo={onUndo && e.clientId === fresh ? () => onUndo(e.clientId) : undefined}
              />
            ))}
          </ul>
        </section>
      ))}
      {entries.length > limit && (
        <Button kind="link" block onClick={() => setLimit(limit + PAGE)}>
          Show older
        </Button>
      )}
    </>
  );
}

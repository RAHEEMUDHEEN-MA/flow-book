// The app opens here: one input. Type "120 chai", press Enter, done. Everything is saved on the phone.

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { useEntries } from '../app/useEntries';
import { Icon } from '../app/icons';
import { dayKey, dayLabel, timeLabel } from '../lib/day';
import { frequentExpenses } from '../lib/frequent';
import { formatPaise } from '../lib/money';
import { parseQuickAdd, type QuickAddError } from '../lib/quickAdd/parse';
import { store, type Entry, type NewEntry } from '../lib/store/store';

const MESSAGES: Record<QuickAddError, string> = {
  empty: 'Type an amount, like 120 chai',
  'no-amount': 'Add an amount at the start or end, like 120 chai',
  'zero-amount': 'The amount can’t be zero',
  'too-many-decimals': 'Use at most two decimal places',
  'too-large': 'That amount is too large',
};

const UNDO_MS = 6000;
const SHOWN = 50;

const signed = (e: { type: Entry['type']; amountPaise: number }) => `${e.type === 'income' ? '+' : ''}${formatPaise(e.amountPaise)}`;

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

export function HomeScreen(): ReactElement {
  const { entries, failed } = useEntries();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<Entry | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const preview = useMemo(() => {
    const r = parseQuickAdd(text);
    if (!r.ok) return '';
    return `${r.type === 'income' ? 'Income' : 'Expense'} ${formatPaise(r.amountPaise)}${r.description ? ` · ${r.description}` : ''}`;
  }, [text]);

  useEffect(() => {
    if (!saved) return undefined;
    const timer = window.setTimeout(() => setSaved(null), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [saved]);

  const add = (entry: NewEntry, typed = '') => {
    setError('');
    store.addEntry(entry).then(setSaved, (e) => {
      console.error('Could not save entry', e);
      setText((now) => now || typed);
      setError('Could not save on this phone');
    });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const r = parseQuickAdd(text);
    if (!r.ok) {
      setError(MESSAGES[r.error]);
      return;
    }
    setText('');
    add({ type: r.type, amountPaise: r.amountPaise, description: r.description, source: 'quick' }, text);
    input.current?.focus();
  };

  const chips = useMemo(() => frequentExpenses(entries ?? []), [entries]);
  const days = useMemo(() => byDay((entries ?? []).slice(0, SHOWN)), [entries]);
  const now = Date.now();
  const spentToday = (entries ?? [])
    .filter((e) => e.type === 'expense' && dayKey(e.occurredAt) === dayKey(now))
    .reduce((sum, e) => sum + e.amountPaise, 0);

  return (
    <main className="page">
      <section className="hero">
        <div className="hero-label">Spent today</div>
        <div className="money-big num">{formatPaise(spentToday)}</div>
      </section>

      <form className="quick" onSubmit={submit}>
        <input
          ref={input}
          className={`quick-input ${error ? 'error' : ''}`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError('');
          }}
          placeholder="120 chai"
          aria-label="New entry, for example 120 chai"
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="done"
        />
        <button className="quick-add" type="submit" aria-label="Add">
          <Icon name="plus" size={26} />
        </button>
      </form>
      <p className={`quick-note ${error ? 'bad' : ''}`} role="status">
        {error || preview || 'Start with + for income'}
      </p>

      {chips.length > 0 && (
        <div className="chips">
          {chips.map((c) => (
            <button key={`${c.description}|${c.amountPaise}`} className="chip" onClick={() => add({ type: 'expense', ...c, source: 'chip' })}>
              {c.description} <span className="num">{formatPaise(c.amountPaise)}</span>
            </button>
          ))}
        </div>
      )}

      {failed && <div className="banner">This browser is not letting the app save. Private browsing can cause this.</div>}

      {entries?.length === 0 && (
        <div className="empty">
          <div className="empty-icon">
            <Icon name="wallet" size={26} />
          </div>
          <div className="strong">No entries yet</div>
          <div className="small muted">Type an amount and a word, then press Enter.</div>
        </div>
      )}

      {days.map((day) => (
        <section key={day.key}>
          <div className="section-label">
            <span>{dayLabel(day.at, now)}</span>
            {day.spent > 0 && <span className="num">{formatPaise(day.spent)}</span>}
          </div>
          <div className="card list">
            {day.rows.map((e) => (
              <div key={e.clientId} className="list-item">
                <div className="grow">
                  <div className="name">{e.description || (e.type === 'income' ? 'Income' : 'Expense')}</div>
                  <div className="tiny faint">{timeLabel(e.occurredAt)}</div>
                </div>
                <div className={`strong num ${e.type === 'income' ? 'income' : ''}`}>{signed(e)}</div>
              </div>
            ))}
          </div>
        </section>
      ))}

      {saved && (
        <div className="toast" role="status">
          <span className="grow">
            Saved {signed(saved)} {saved.description}
          </span>
          <button
            onClick={() => {
              void store.deleteEntry(saved.clientId);
              setSaved(null);
            }}
          >
            Undo
          </button>
        </div>
      )}
    </main>
  );
}

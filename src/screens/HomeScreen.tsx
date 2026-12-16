// The app opens here: one input. Type "120 chai", press Enter, done. Everything is saved on the phone.

import { useMemo, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { Icon } from '../app/icons';
import { showToast } from '../app/toast';
import { useData } from '../app/useStore';
import { EntryList } from '../components/EntryList';
import { InstallCard } from '../components/InstallCard';
import { SignInCard } from '../components/SignInCard';
import { dayKey } from '../lib/day';
import { signed } from '../lib/entryText';
import { frequentExpenses } from '../lib/frequent';
import { formatPaise } from '../lib/money';
import { parseQuickAdd, type QuickAddError } from '../lib/quickAdd/parse';
import { store, type NewEntry } from '../lib/store/store';

const MESSAGES: Record<QuickAddError, string> = {
  empty: 'Type an amount, like 120 chai',
  'no-amount': 'Add an amount at the start or end, like 120 chai',
  'zero-amount': 'The amount can’t be zero',
  'too-many-decimals': 'Use at most two decimal places',
  'too-large': 'That amount is too large',
};

/** Asks the browser not to clear this site's data when space runs low. */
const keepData = () => void navigator.storage?.persist?.().catch(() => undefined);

export function HomeScreen(): ReactElement {
  const { data, failed } = useData();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const entries = useMemo(() => data?.entries ?? [], [data]);

  const preview = useMemo(() => {
    const r = parseQuickAdd(text);
    if (!r.ok) return '';
    return `${r.type === 'income' ? 'Income' : 'Expense'} ${formatPaise(r.amountPaise)}${r.description ? ` · ${r.description}` : ''}`;
  }, [text]);

  const add = (entry: NewEntry, typed = '') => {
    setError('');
    store.addEntry(entry).then(
      (made) => {
        showToast(`Saved ${signed(made)} ${made.description}`, () => void store.deleteEntry(made.clientId));
        keepData();
      },
      (e) => {
        console.error('Could not save entry', e);
        setText((now) => now || typed);
        setError('Could not save on this phone');
      },
    );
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

  const chips = useMemo(() => frequentExpenses(entries), [entries]);
  const today = dayKey(Date.now());
  const spentToday = entries.filter((e) => e.type === 'expense' && dayKey(e.occurredAt) === today).reduce((sum, e) => sum + e.amountPaise, 0);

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
          maxLength={200}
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

      {entries.length >= 3 && (
        <>
          <SignInCard />
          <InstallCard />
        </>
      )}

      {data && entries.length === 0 && (
        <div className="empty">
          <div className="empty-icon">
            <Icon name="wallet" size={26} />
          </div>
          <div className="strong">No entries yet</div>
          <div className="small muted">Type an amount and a word, then press Enter.</div>
        </div>
      )}

      <EntryList entries={entries} allEntries={entries} books={data?.books ?? []} />
    </main>
  );
}

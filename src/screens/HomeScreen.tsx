// The app opens here: type the amount on the pad, then tap what it was for, which saves. A usual word with nothing
// typed saves its usual amount in one tap. The entries wait in a panel at the bottom that is pulled up to read.
// Everything is kept on the phone, so nothing here waits for a network.

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { useAccount, CODE_SEEN } from '../app/account';
import { Mark } from '../components/ui/Mark';
import { Icon } from '../app/icons';
import { applyUpdate, useUpdateReady } from '../app/update';
import { useChipPrefs } from '../app/useChipPrefs';
import { useData } from '../app/useStore';
import { BookPicker } from '../components/BookPicker';
import { CategoryIcon } from '../components/CategoryIcon';
import { ChipSheet } from '../components/ChipSheet';
import { EntryGroups } from '../components/EntryGroups';
import { EntrySheet } from '../components/EntrySheet';
import { Amount } from '../components/ui/Amount';
import { Button } from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import type { Detent } from '../components/ui/detents';
import { EmptyState } from '../components/ui/EmptyState';
import { Keypad } from '../components/ui/Keypad';
import { pressKey } from '../components/ui/keypadInput';
import { Panel } from '../components/ui/Panel';
import { Status } from '../components/ui/Status';
import { UndoBar } from '../components/ui/UndoBar';
import { useRoll } from '../components/ui/useRoll';
import { useSettle } from '../components/ui/useSettle';
import { categoryOfWord } from '../lib/category';
import { clearAmount, hide, pin, setAmount, unhide, unpin, wordKey } from '../lib/chipPrefs';
import { dayKey } from '../lib/day';
import { label, signed } from '../lib/entryText';
import { frequentWords } from '../lib/frequentWords';
import { formatPaise, paiseToInput } from '../lib/money';
import { padEntry, padPaise } from '../lib/padEntry';
import { store, type Entry } from '../lib/store/store';
import './home.css';

/** Asks the browser not to clear this site's data when space runs low. */
const keepData = () => void navigator.storage?.persist?.().catch(() => undefined);

const UNDO_MS = 6000;

/** The India day now, refreshed when the app comes back to the front, so a phone left open overnight starts a new day. */
const useToday = (): string => {
  const [today, setToday] = useState(() => dayKey(Date.now()));
  useEffect(() => {
    const refresh = () => setToday(dayKey(Date.now()));
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return today;
};

const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName));

/** The recovery-code reminder waits until the person has some entries worth keeping. */
const REMIND_AFTER = 5;

export function HomeScreen(): ReactElement {
  const { data, failed } = useData();
  const today = useToday();
  const updateReady = useUpdateReady();
  const { account, guestName } = useAccount();
  const [digits, setDigits] = useState('');
  const [income, setIncome] = useState(false);
  const [other, setOther] = useState(false);
  const [word, setWord] = useState('');
  const [error, setError] = useState('');
  // Once you reach for the pad, the big figure is the entry you are about to make, not today's total.
  const [entering, setEntering] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [open, setOpen] = useState<Entry | null>(null);
  const [prefs, changePrefs] = useChipPrefs();
  const [holding, setHolding] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [detent, setDetent] = useState<Detent>('peek');
  const [deleted, setDeleted] = useState<{ id: string; text: string } | null>(null);
  const undone = useRef({ id: '', digits: '', income: false });
  const pad = useRef({ digits, income });
  pad.current = { digits, income };
  const list = useRef<HTMLUListElement>(null);

  const entries = useMemo(() => data?.entries ?? [], [data]);
  const books = data?.books ?? [];
  const todays = useMemo(() => entries.filter((e) => dayKey(e.occurredAt) === today), [entries, today]);
  const spent = data ? todays.reduce((sum, e) => sum + (e.type === 'expense' ? e.amountPaise : 0), 0) : null;
  const total = useRoll(spent);
  const knownTags = useMemo(() => [...new Set(entries.flatMap((e) => e.tags))].slice(0, 12), [entries]);
  const bookName = books.length > 1 ? new Map(books.map((b) => [b.clientId, b.name])) : null;
  const target = books.find((b) => b.clientId === data?.defaultBookId) ?? books[0];
  useSettle(list, todays.map((e) => e.clientId).join());

  useEffect(() => {
    if (!deleted) return undefined;
    const timer = window.setTimeout(() => setDeleted(null), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [deleted]);

  const paise = padPaise(digits);
  // Typing needs the keypad in view: the entries panel goes back to its peek.
  const typing = Boolean(digits) || other;
  useEffect(() => {
    if (typing) setDetent('peek');
  }, [typing]);
  // From this person's own entries: with an amount on the pad, the words that cost that come first.
  const incomeWords = Boolean(digits) && income;
  const words = useMemo(() => frequentWords(entries, { income: incomeWords, paise, prefs }), [entries, incomeWords, paise, prefs]);
  // While typing, show exactly what was typed ("12." stays "12."), grouped the Indian way. It never animates.
  const [whole, fraction] = digits.split('.');
  const typed = `${income ? '+' : ''}${formatPaise(Number(whole || 0) * 100)}${fraction === undefined ? '' : `.${fraction}`}`;

  /** Saves what is on the pad with `what` it was for. `usual`: a word's usual amount, used when nothing is typed. */
  const save = (what: string, source: 'quick' | 'chip', usual: number | null = null) => {
    const useUsual = !digits && usual !== null;
    const result = padEntry(useUsual ? paiseToInput(usual) : digits, useUsual ? false : income, what, source);
    if (!result.ok) {
      if (digits) setError(result.message);
      else {
        setError('');
        setEntering(true);
      }
      return;
    }
    const before = { digits, income };
    if (what) changePrefs((p) => unhide(p, what));
    // The pad is clear at once, so the next amount can start while this one is written.
    setDigits('');
    setEntering(false);
    setIncome(false);
    setOther(false);
    setWord('');
    setError('');
    setDeleted(null);
    store.addEntry(result.entry).then(
      (made) => {
        undone.current = { id: made.clientId, ...before };
        setFresh(made.clientId);
        keepData();
      },
      (e) => {
        console.error('Could not save entry', e);
        if (!pad.current.digits) {
          setDigits(before.digits);
          setIncome(before.income);
        }
        setError('Could not save on this phone');
      },
    );
  };

  const undo = (id: string) => {
    void store.deleteEntry(id);
    setFresh(null);
    // Back onto the pad to be fixed, unless the next amount is already being typed.
    if (undone.current.id === id && !pad.current.digits) {
      setDigits(undone.current.digits);
      setIncome(undone.current.income);
    }
  };

  const remove = (entry: Entry) => {
    void store.deleteEntry(entry.clientId);
    setDeleted({ id: entry.clientId, text: `Deleted ${signed(entry)} ${label(entry)}` });
    setOpen(null);
  };

  // On a computer the number keys type on the pad too.
  const keyed = useRef({ other, open: Boolean(open), save });
  keyed.current = { other, open: Boolean(open), save };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || keyed.current.other || keyed.current.open || isTyping(e.target)) return;
      const key = e.key === 'Backspace' ? 'back' : /^[\d.]$/.test(e.key) ? e.key : '';
      if (key) {
        setError('');
        setDigits((d) => pressKey(d, key));
      } else if (e.key === 'Enter') keyed.current.save('', 'quick');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submitOther = (event: FormEvent) => {
    event.preventDefault();
    save(word, 'quick');
  };

  const initial = (account?.name ?? guestName ?? '?').trim().charAt(0).toUpperCase() || '?';
  const count = todays.length;

  return (
    <main className={`home ${other ? 'home-typing-word' : ''}`} data-detent={detent}>
      <header className="home-top">
        <Mark size={38} className="home-mark" />
        <a className="home-avatar" href="#/more" aria-label="Account and settings">
          {initial}
        </a>
      </header>

      <div className="home-main">
        <Amount
          caption={digits || entering ? (income ? 'Income' : 'New expense') : bookName ? 'Spent today · all books' : 'Spent today'}
          value={digits ? typed : entering ? '₹0' : total === null ? null : formatPaise(total)}
          muted={!digits && entering}
          income={Boolean(digits) && income}
          error={error}
        >
          {digits ? (
            <>
              Tap what it was for
              <Button kind="link" onClick={() => setIncome(!income)}>
                {income ? 'Make expense' : 'Make income'}
              </Button>
            </>
          ) : entering ? (
            'Type an amount'
          ) : fresh ? (
            <span className="logged ui-appear">✓ Logged</span>
          ) : (
            words.length > 0 ? 'Type an amount, or tap a usual one' : data && entries.length === 0 ? 'Type an amount, then tap what it was for' : 'Type an amount'
          )}
        </Amount>

        {updateReady && (
          <Status
            action={
              <Button kind="link" onClick={applyUpdate}>
                Update
              </Button>
            }
          >
            A new version is ready.
          </Status>
        )}
        {account?.guest && entries.length >= REMIND_AFTER && !localStorage.getItem(CODE_SEEN) && (
          <Status
            action={
              <a className="ui-btn ui-btn-link" href="#/more">
                Save it
              </a>
            }
          >
            Save your recovery code
          </Status>
        )}
        {failed && <Status tone="error">This browser is not letting the app save. Private browsing can cause this.</Status>}
        {deleted && (
          <UndoBar
            text={deleted.text}
            onUndo={() => {
              void store.restoreEntry(deleted.id);
              setDeleted(null);
            }}
          />
        )}

        {other ? (
          <form className="other-form" onSubmit={submitOther}>
            <input className="ui-input" value={word} onChange={(e) => setWord(e.target.value)} placeholder="What for?" aria-label="What was it for" maxLength={200} autoFocus autoComplete="off" autoCapitalize="none" enterKeyHint="done" />
            <Button onClick={() => setOther(false)}>Back</Button>
            <Button kind="primary" type="submit">
              Save
            </Button>
          </form>
        ) : (
          <>
            <div className="ui-chip-row">
              <Chip word="Other…" other className="ui-chip-pill" icon={<Icon name="plus" size={16} />} onClick={() => (paise ? setOther(true) : setEntering(true))} />
              {words.length === 0 && <span className="ui-chip-row-hint">{income && digits ? 'Income you name shows up here' : 'Words you use often show up here'}</span>}
              {words.map((w) => (
                <Chip
                  key={w.word}
                  word={w.word}
                  className="ui-chip-pill"
                  icon={<CategoryIcon category={categoryOfWord(w.word)} size={18} />}
                  amount={!digits && w.amountPaise !== null ? formatPaise(w.amountPaise) : undefined}
                  onClick={() => save(w.word, 'chip', w.amountPaise)}
                  onHold={() => setHolding(w.word)}
                />
              ))}
            </div>
            <Keypad
              onChange={(next) => {
                setError('');
                setDigits(next);
              }}
              onSave={() => save('', 'quick')}
              ready={paise > 0}
              saveLabel={paise > 0 ? `Save ${income ? '+' : ''}${formatPaise(paise)}` : 'Type an amount'}
              lead={
                <button type="button" className="home-book" onClick={() => setPicking(true)} aria-label={`Saving to ${target?.name ?? 'Personal'}. Change book`}>
                  <span className="home-book-text">
                    <small>Saving to</small>
                    <span>{target?.name ?? 'Personal'}</span>
                  </span>
                  <Icon name="down" size={16} />
                </button>
              }
            />
          </>
        )}
      </div>

      {!other && (
        <Panel
          detent={detent}
          onDetent={setDetent}
          label="Entries"
          header={
            <span className="home-panel-head">
              <span className="home-panel-title">Entries</span>
              <span className="home-panel-sum">
                {entries.length ? (count === entries.length ? `${count} today` : `${count} today · ${entries.length} in all`) : ''}
              </span>
            </span>
          }
        >
          {data && entries.length === 0 ? (
            <EmptyState title="Entries you save show up here" />
          ) : (
            <EntryGroups entries={entries} bookName={bookName} fresh={fresh} onOpen={setOpen} onUndo={undo} onDelete={remove} firstList={list} />
          )}
        </Panel>
      )}

      {picking && target && <BookPicker books={books} current={target.clientId} onClose={() => setPicking(false)} />}
      {holding && (
        <ChipSheet
          word={holding}
          amountPaise={words.find((w) => w.word === holding)?.amountPaise ?? null}
          pinned={prefs.pinned.includes(wordKey(holding))}
          amountSet={wordKey(holding) in prefs.amounts}
          onPin={() => (changePrefs((p) => (p.pinned.includes(wordKey(holding)) ? unpin(p, holding) : pin(p, holding))), setHolding(null))}
          onAmount={(paise) => (changePrefs((p) => setAmount(p, holding, paise)), setHolding(null))}
          onClearAmount={() => (changePrefs((p) => clearAmount(p, holding)), setHolding(null))}
          onRemove={() => (changePrefs((p) => hide(p, holding)), setHolding(null))}
          onClose={() => setHolding(null)}
        />
      )}
      {open && <EntrySheet entry={open} books={books} knownTags={knownTags} onClose={() => setOpen(null)} onDelete={() => remove(open)} />}
    </main>
  );
}

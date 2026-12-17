// The app opens here: type the amount on the pad, then tap what it was for, which saves. A usual word with nothing
// typed saves its usual amount in one tap. Everything is kept on the phone, so nothing here waits for a network.

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactElement, type UIEvent } from 'react';
import { useChipPrefs } from '../app/useChipPrefs';
import { CODE_SEEN, useAccount } from '../app/account';
import { Icon } from '../app/icons';
import { BookPicker } from '../components/BookPicker';
import { applyUpdate, useUpdateReady } from '../app/update';
import { useData } from '../app/useStore';
import { ChipSheet } from '../components/ChipSheet';
import { EntrySheet } from '../components/EntrySheet';
import { Amount } from '../components/ui/Amount';
import { Button } from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import { EmptyState } from '../components/ui/EmptyState';
import { EntryRow } from '../components/ui/EntryRow';
import { Keypad } from '../components/ui/Keypad';
import { pressKey } from '../components/ui/keypadInput';
import { Status } from '../components/ui/Status';
import { UndoBar } from '../components/ui/UndoBar';
import { useRoll } from '../components/ui/useRoll';
import { useSettle } from '../components/ui/useSettle';
import { clearAmount, hide, pin, setAmount, unhide, unpin, wordKey } from '../lib/chipPrefs';
import { dayKey, timeLabel } from '../lib/day';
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
/** A little longer than the pad's slide (--dur-tuck in home.css, 420ms). */
const SLIDE_MS = 600;
/** How far the list must be scrolled (pixels) before the keypad tucks away, and back up before it returns. */
const DOWN_TO_HIDE = 56;
const UP_TO_SHOW = 40;
/** The bar explains itself the first few times the keypad tucks away. */
const HINT_KEY = 'flowbook.dockHints';
const HINT_TIMES = 3;

export function HomeScreen(): ReactElement {
  const { data, failed } = useData();
  const today = useToday();
  const updateReady = useUpdateReady();
  const { account } = useAccount();
  const [digits, setDigits] = useState('');
  const [income, setIncome] = useState(false);
  const [other, setOther] = useState(false);
  const [word, setWord] = useState('');
  const [error, setError] = useState('');
  const [fresh, setFresh] = useState<string | null>(null);
  const [open, setOpen] = useState<Entry | null>(null);
  const [prefs, changePrefs] = useChipPrefs();
  const [holding, setHolding] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [tucked, setTucked] = useState(false);
  const lastTop = useRef(0);
  const settling = useRef(0);
  const travel = useRef(0);
  const [hint, setHint] = useState(false);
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
  useSettle(list, todays.map((e) => e.clientId).join());

  useEffect(() => {
    if (!deleted) return undefined;
    const timer = window.setTimeout(() => setDeleted(null), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [deleted]);

  const paise = padPaise(digits);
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
      setError(result.message);
      return;
    }
    const before = { digits, income };
    if (what) changePrefs((p) => unhide(p, what));
    // The pad is clear at once, so the next amount can start while this one is written.
    setDigits('');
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

  const older = entries.length > todays.length;

  // The book for new entries, named beside the caption when there is a choice.
  const target = books.find((b) => b.clientId === data?.defaultBookId) ?? books[0];
  const bookButton =
    books.length > 1 && target ? (
      <>
        {' · '}
        <button type="button" className="ui-book" onClick={() => setPicking(true)} aria-label={`Adding to ${target.name}. Change book`}>
          {target.name} ▾
        </button>
      </>
    ) : null;

  // The keypad is a dock that follows the reader, like the toolbar in Safari: a clear scroll down tucks it into the
  // Add bar, a clear scroll up (or the top of the list, or a tap or swipe up on the bar) brings it back. Small
  // movements do nothing, so it never reacts to a twitch. The list growing into the freed room moves its scroll
  // position by itself, so scrolls during the slide are ignored. Once everything fits there is nothing to scroll,
  // and only the bar brings the keypad back.
  const typing = Boolean(digits) || other;
  const hidden = tucked && !typing;
  const tuck = (on: boolean) => {
    settling.current = Date.now() + SLIDE_MS;
    travel.current = 0;
    setTucked(on);
    if (on) {
      // The first few times, the bar says how to get the keypad back.
      const seen = Number(localStorage.getItem(HINT_KEY) ?? 0);
      setHint(seen < HINT_TIMES);
      localStorage.setItem(HINT_KEY, String(seen + 1));
    }
  };
  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    const top = el.scrollTop;
    const moved = top - lastTop.current;
    lastTop.current = top;
    if (Date.now() < settling.current) return;
    // Distance travelled in the current direction; turning round starts again.
    travel.current = Math.sign(moved) === Math.sign(travel.current) ? travel.current + moved : moved;
    const longer = el.scrollHeight > el.clientHeight + 8;
    if (tucked) {
      if (longer && (top <= 0 || travel.current < -UP_TO_SHOW)) tuck(false);
    } else if (longer && top > DOWN_TO_HIDE && travel.current > DOWN_TO_HIDE) {
      tuck(true);
    }
  };
  const swipe = useRef(0);

  return (
    <main className="home">
      <Amount
        caption={
          <>
            {digits ? (income ? 'Income' : 'Expense') : 'Spent today'}
            {bookButton}
          </>
        }
        value={digits ? typed : total === null ? null : formatPaise(total)}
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
        ) : fresh ? (
          <span className="logged ui-appear">✓ Logged</span>
        ) : (
          words.length > 0 ? 'Type an amount, or tap a usual one' : 'Type an amount'
        )}
      </Amount>

      <div className="home-scroll" onScroll={onScroll}>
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
            Save your recovery code, the only way back if you lose this phone.
          </Status>
        )}
        {failed && <Status tone="error">This browser is not letting the app save. Private browsing can cause this.</Status>}
        {data && todays.length === 0 && <EmptyState title="Nothing today yet" hint="Type an amount, then tap what it was for." />}
        <ul className="ui-rows" ref={list}>
          {todays.map((e) => (
            <EntryRow
              key={e.clientId}
              rowKey={e.clientId}
              title={label(e)}
              meta={[e.type === 'income' && e.description ? 'Income' : null, timeLabel(e.occurredAt), bookName?.get(e.bookId), ...e.tags.map((t) => `#${t}`)].filter(Boolean).join(' · ')}
              amount={signed(e)}
              income={e.type === 'income'}
              arriving={e.clientId === fresh}
              onOpen={() => setOpen(e)}
              onUndo={e.clientId === fresh ? () => undo(e.clientId) : undefined}
            />
          ))}
        </ul>
        {older && (
          <a className="ui-btn ui-btn-link home-older" href="#/books">
            Older entries
          </a>
        )}
      </div>

      <div className={`home-add ${hidden ? 'shown' : ''}`} aria-hidden={!hidden || undefined}>
        <div className="home-add-inner">
          <div
            onTouchStart={(e) => void (swipe.current = e.touches[0].clientY)}
            onTouchEnd={(e) => e.changedTouches[0].clientY - swipe.current < -24 && tuck(false)}
          >
            <button
              type="button"
              className="home-dock"
              tabIndex={hidden ? 0 : -1}
              aria-expanded={!hidden}
              onClick={() => {
                tuck(false);
                list.current?.parentElement?.scrollTo({ top: 0 });
              }}
            >
              <span className="home-dock-grip" aria-hidden="true" />
              <span className="home-dock-row">
                <Icon name="up" size={20} />
                Add entry
              </span>
              {hint && <span className="home-dock-hint">Or scroll up to bring the keypad back</span>}
            </button>
          </div>
        </div>
      </div>
      <div className={`home-pad ${hidden ? 'tucked' : ''}`} aria-hidden={hidden || undefined}>
        <div className="home-pad-inner">
        <div className="home-pad-body">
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
            <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="What for?" aria-label="What was it for" maxLength={200} autoFocus autoComplete="off" autoCapitalize="none" enterKeyHint="done" />
            <Button onClick={() => setOther(false)}>Back</Button>
            <Button kind="primary" type="submit">
              Save
            </Button>
          </form>
        ) : (
          <>
            <div className="ui-chips">
              {words.map((w) => (
                <Chip
                  key={w.word}
                  word={w.word}
                  amount={!digits && w.amountPaise !== null ? formatPaise(w.amountPaise) : undefined}
                  onClick={() => save(w.word, 'chip', w.amountPaise)}
                  onHold={() => setHolding(w.word)}
                />
              ))}
              <Chip word="Other…" other onClick={() => (paise ? setOther(true) : setError('Type an amount first'))} />
            </div>
            <Keypad
              onChange={(next) => {
                setError('');
                setDigits(next);
              }}
              onSave={() => save('', 'quick')}
              ready={paise > 0}
            />
          </>
        )}
        </div>
        </div>
      </div>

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

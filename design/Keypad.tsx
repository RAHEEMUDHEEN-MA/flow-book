// The keypad screen, built from the components: type the amount, then tap what it was for, which saves.

import { useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { Amount } from '../src/components/ui/Amount';
import { Button } from '../src/components/ui/Button';
import { Chip } from '../src/components/ui/Chip';
import { EntryRow } from '../src/components/ui/EntryRow';
import { Keypad as Pad } from '../src/components/ui/Keypad';
import { Sheet } from '../src/components/ui/Sheet';
import { UndoBar } from '../src/components/ui/UndoBar';
import { useRoll } from '../src/components/ui/useRoll';
import { useSettle } from '../src/components/ui/useSettle';
import { Tabs } from './parts';
import { categoryOf, formatPaise, useKeyboard, useMock, type Item } from './shared';

/** Each word with its usual amount: with nothing typed, one tap repeats it. */
const WORDS = [
  { what: 'chai', paise: 1200 },
  { what: 'bus', paise: 4000 },
  { what: 'lunch', paise: 14000 },
  { what: 'auto', paise: 6000 },
  { what: 'milk', paise: 2800 },
];

const nameOf = (i: Item) => i.what || (i.income ? 'Income' : 'Expense');
const amountOf = (i: Item) => `${i.income ? '+' : ''}${formatPaise(i.paise)}`;

export function Keypad(): ReactElement {
  const m = useMock();
  const total = useRoll(m.spent);
  const keyboard = useKeyboard();
  const [digits, setDigits] = useState('');
  const [income, setIncome] = useState(false);
  const [other, setOther] = useState(false);
  const [word, setWord] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState<Item | null>(null);
  const [deleted, setDeleted] = useState('');
  const undone = useRef({ digits: '', income: false });
  const list = useRef<HTMLUListElement>(null);
  const rows = [...m.items].reverse();
  useSettle(list, rows.map((i) => i.id).join());

  useEffect(() => {
    if (!deleted) return undefined;
    const timer = window.setTimeout(() => setDeleted(''), 6000);
    return () => window.clearTimeout(timer);
  }, [deleted]);

  const paise = Math.round(Number(digits || 0) * 100);
  // While typing, show exactly what was typed ("12." stays "12."), grouped the Indian way. It never animates.
  const [whole, fraction] = digits.split('.');
  const typed = `${income ? '+' : ''}${formatPaise(Number(whole || 0) * 100)}${fraction === undefined ? '' : `.${fraction}`}`;

  const save = (what: string, amount = paise) => {
    if (!amount) {
      setError('Type an amount first');
      return;
    }
    undone.current = { digits, income };
    m.add({ what, paise: amount, income, category: categoryOf(what) });
    setDigits('');
    setIncome(false);
    setOther(false);
    setWord('');
    setError('');
    setDeleted('');
  };

  const submitOther = (event: FormEvent) => {
    event.preventDefault();
    save(word.trim());
  };

  return (
    <div className="screen">
      <Amount
        caption={digits ? (income ? 'Income' : 'Expense') : 'Spent today'}
        value={digits ? typed : formatPaise(total ?? 0)}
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
        ) : m.logged ? (
          <span className="logged ui-appear">✓ Today’s logged</span>
        ) : (
          'Type an amount, or tap a usual one'
        )}
      </Amount>

      <div className="scroll">
        <ul className="ui-rows" ref={list}>
          {rows.map((i) => (
            <EntryRow
              key={i.id}
              rowKey={i.id}
              title={nameOf(i)}
              meta={[i.income && i.what ? 'Income' : null, i.category, i.time].filter(Boolean).join(' · ')}
              amount={amountOf(i)}
              income={i.income}
              arriving={i.id === m.fresh}
              onOpen={() => setOpen(i)}
              onUndo={
                i.id === m.fresh
                  ? () => {
                      m.undo();
                      // Back onto the pad to be fixed, unless the next amount is already being typed.
                      if (!digits) {
                        setDigits(undone.current.digits);
                        setIncome(undone.current.income);
                      }
                    }
                  : undefined
              }
            />
          ))}
        </ul>
      </div>

      <div className="pad-area">
        {deleted && (
          <UndoBar
            text={deleted}
            onUndo={() => {
              m.restoreRemoved();
              setDeleted('');
            }}
          />
        )}
        {other ? (
          <form className="other-form" onSubmit={submitOther}>
            <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="What for?" aria-label="What was it for" autoFocus autoComplete="off" autoCapitalize="none" enterKeyHint="done" />
            <Button onClick={() => setOther(false)}>Back</Button>
            <Button kind="primary" type="submit">
              Save
            </Button>
          </form>
        ) : (
          <>
            <div className="ui-chips">
              {WORDS.map((w) => (
                <Chip key={w.what} word={w.what} amount={digits ? undefined : formatPaise(w.paise)} onClick={() => save(w.what, digits ? paise : w.paise)} />
              ))}
              <Chip word="Other…" other onClick={() => (paise ? setOther(true) : setError('Type an amount first'))} />
            </div>
            <Pad
              onChange={(next) => {
                setError('');
                setDigits(next);
              }}
              onSave={() => save('')}
              ready={paise > 0}
            />
          </>
        )}
      </div>
      {!keyboard && <Tabs />}

      {open && (
        <Sheet title={`${amountOf(open)} ${nameOf(open)}`} onClose={() => setOpen(null)}>
          <Button
            kind="danger"
            block
            onClick={() => {
              m.remove(open.id);
              setDeleted(`Deleted ${amountOf(open)} ${nameOf(open)}`);
              setOpen(null);
            }}
          >
            Delete
          </Button>
        </Sheet>
      )}
    </div>
  );
}

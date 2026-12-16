// Screen 2, "Keypad": the app's own number pad. Type the amount, then tap what it was for, which saves.

import { useRef, useState, type FormEvent, type ReactElement } from 'react';
import { fit } from './fit';
import { Recent, Tabs } from './parts';
import { categoryOf, formatPaise, useKeyboard, useMock, useRoll } from './shared';

/** Each word with its usual amount: with nothing typed, one tap repeats it. */
const WORDS = [
  { what: 'chai', paise: 1200 },
  { what: 'bus', paise: 4000 },
  { what: 'lunch', paise: 14000 },
  { what: 'auto', paise: 6000 },
  { what: 'milk', paise: 2800 },
];

export function Keypad(): ReactElement {
  const m = useMock();
  const total = useRoll(m.spent);
  const keyboard = useKeyboard();
  const [digits, setDigits] = useState('');
  const [income, setIncome] = useState(false);
  const [other, setOther] = useState(false);
  const [word, setWord] = useState('');
  const [error, setError] = useState('');
  const undone = useRef('');

  const paise = Math.round(Number(digits || 0) * 100);
  // While typing, show exactly what was typed ("12." stays "12."), grouped the Indian way.
  const [whole, fraction] = digits.split('.');
  const typed = `${income ? '+' : ''}${formatPaise(Number(whole || 0) * 100)}${fraction === undefined ? '' : `.${fraction}`}`;
  const hero = digits ? typed : formatPaise(total);

  const press = (key: string) => {
    setError('');
    setDigits((now) => {
      const next = now + key;
      if (!/^(?:0|[1-9]\d{0,7})?(?:\.\d{0,2})?$/.test(next)) return now;
      return next.startsWith('.') ? `0${next}` : next;
    });
  };

  const save = (what: string, amount = paise) => {
    if (!amount) {
      setError('Type an amount first');
      return;
    }
    undone.current = digits;
    m.add({ what, paise: amount, income, category: categoryOf(what) });
    setDigits('');
    setIncome(false);
    setOther(false);
    setWord('');
    setError('');
  };

  const submitOther = (event: FormEvent) => {
    event.preventDefault();
    save(word.trim());
  };

  return (
    <div className="screen">
      <section className="hero-area" aria-live="polite">
        <p className="caption">{digits ? (income ? 'Income' : 'Expense') : 'Spent today'}</p>
        <p className={`hero num ${digits && income ? 'income' : ''}`} style={{ fontSize: fit(hero) }}>
          {hero}
        </p>
        <p className="under">
          {error ? (
            <span className="error">! {error}</span>
          ) : digits ? (
            <>
              Tap what it was for
              <button className="kind press" onClick={() => setIncome(!income)}>
                {income ? 'Make expense' : 'Make income'}
              </button>
            </>
          ) : m.logged ? (
            <span className="logged appear">
              <b>✓</b> Today’s logged
            </span>
          ) : (
            'Type an amount, or tap a usual one'
          )}
        </p>
      </section>

      <div className="scroll">
        <Recent
          items={m.items}
          fresh={m.fresh}
          onUndo={() => {
            m.undo();
            setDigits(undone.current);
          }}
        />
      </div>

      <div className="pad-area">
        {other ? (
          <form className="other-form" onSubmit={submitOther}>
            <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="What for?" aria-label="What was it for" autoFocus autoComplete="off" autoCapitalize="none" enterKeyHint="done" />
            <button type="button" onClick={() => setOther(false)}>
              Back
            </button>
            <button className="go" type="submit">
              Save
            </button>
          </form>
        ) : (
          <>
            <div className="words">
              {WORDS.map((w) => (
                <button key={w.what} className="word press" onClick={() => save(w.what, digits ? paise : w.paise)}>
                  {w.what}
                  {!digits && <small className="num">{formatPaise(w.paise)}</small>}
                </button>
              ))}
              <button className="word other press" onClick={() => (paise ? setOther(true) : setError('Type an amount first'))}>
                Other…
              </button>
            </div>
            <div className="pad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((k, n) => (
                <button key={k} className="key press" style={{ gridColumn: (n % 3) + 1 }} onClick={() => press(k)}>
                  {k}
                </button>
              ))}
              <button className="key press" aria-label="Delete last digit" onClick={() => setDigits((d) => d.slice(0, -1))}>
                ⌫
              </button>
              <button className={`key press ok ${paise ? 'ready' : ''}`} onClick={() => save('')}>
                Save
              </button>
            </div>
          </>
        )}
      </div>
      {!keyboard && <Tabs />}
    </div>
  );
}

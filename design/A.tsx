// Direction A, "Ledger": today reads like a receipt that grows downward, newest next to the thumb and the input.

import { useEffect, useRef, type ReactElement } from 'react';
import { CHIPS, formatPaise, useKeyboard, useMock, useRoll } from './shared';

export function DirectionA(): ReactElement {
  const m = useMock();
  const total = useRoll(m.spent);
  const list = useRef<HTMLDivElement>(null);
  useKeyboard();

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [m.items.length]);

  return (
    <div className="screen">
      <header className="head">
        <h1 className="label">Spent today</h1>
        <p className="total num">{formatPaise(total)}</p>
        <p className="done" role="status">
          {m.logged ? <span className="appear">✓ Today’s logged</span> : null}
        </p>
      </header>

      <div className="scroll" ref={list}>
        <div className="bottom">
          {m.items.length === 0 && <p className="empty">Nothing yet today. Type an amount and a word.</p>}
          <ul>
            {m.items.map((i) => (
              <li key={i.id} className={`row ${i.id === m.fresh ? 'arrive fresh' : ''}`}>
                <div className="grow">
                  <span className="what">{i.what || 'Expense'}</span>
                  <span className="meta">{[i.income ? 'Income' : null, i.category, i.time].filter(Boolean).join(' · ')}</span>
                </div>
                {i.id === m.fresh && (
                  <button className="undo press" onClick={m.undo}>
                    Undo
                  </button>
                )}
                <span className="amt num">
                  {i.income ? '+' : ''}
                  {formatPaise(i.paise)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="dock">
        {/* One fixed-height slot: chips while empty, the live reading while typing, so the list never jumps. */}
        <div className="slot">
          <p className={`reading ${m.error ? 'bad' : ''}`} aria-live="polite">
            {m.error ? (
              m.error
            ) : m.reading ? (
              <>
                <b className={`num ${m.reading.paise >= 1_00_00_000 ? 'long' : ''}`}>
                  {m.reading.income ? '+' : ''}
                  {formatPaise(m.reading.paise)}
                </b>
                <span className="tag">{m.reading.category || 'No category'}</span>
                <span>{m.reading.income ? 'Income' : 'Expense'}</span>
              </>
            ) : null}
          </p>
          {!m.text && !m.error && (
            <div className="chips">
              {CHIPS.map((c) => (
                <button key={c.what} className="chip press" onMouseDown={(e) => e.preventDefault()} onClick={() => m.chip(c)}>
                  {c.what} <span className="num">{formatPaise(c.paise)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <form className="entry" onSubmit={m.submit}>
          <input
            ref={m.input}
            value={m.text}
            onChange={(e) => m.type(e.target.value)}
            placeholder="120 chai"
            aria-label="New entry, for example 120 chai"
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            enterKeyHint="done"
          />
          <button className="save press" type="submit" onMouseDown={(e) => e.preventDefault()}>
            Save
          </button>
        </form>
      </div>
    </div>
  );
}

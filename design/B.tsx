// Direction B, "Big number": one number owns the screen. It is today's total until you type, then your amount.

import { useState, type ReactElement } from 'react';
import { CHIPS, formatPaise, useKeyboard, useMock, useRoll } from './shared';

/** Long amounts shrink to fit 360px instead of wrapping. */
const size = (text: string) => `min(${Math.min(5, 30 / Math.max(text.length, 1))}rem, ${150 / Math.max(text.length, 1)}vw)`;

export function DirectionB(): ReactElement {
  const m = useMock();
  const total = useRoll(m.spent);
  const [all, setAll] = useState(false);
  useKeyboard();

  const typing = m.reading;
  const hero = typing ? `${typing.income ? '+' : ''}${formatPaise(typing.paise)}` : formatPaise(total);
  const rows = [...m.items].reverse().slice(0, all ? undefined : 3);

  return (
    <div className="screen">
      <div className="scroll">
        <section className="stage" aria-live="polite">
          <p className="caption">{typing ? (typing.income ? 'Income' : 'Expense') : 'Spent today'}</p>
          <p className="hero num" style={{ fontSize: size(hero) }}>
            {hero}
          </p>
          <p className="under">
            {m.error ? (
              <span className="bad">{m.error}</span>
            ) : typing ? (
              <span className="pill appear">{typing.category || 'No category'}</span>
            ) : m.logged ? (
              <span className="logged appear">
                <span className="tick">✓</span> Today’s logged
              </span>
            ) : m.items.length === 0 ? (
              'Type an amount and a word'
            ) : (
              `${m.items.length} entries`
            )}
          </p>
        </section>

        <ul className="recent">
          {rows.map((i) => (
            <li key={i.id} className={`item ${i.id === m.fresh ? 'arrive' : ''}`}>
              <span className="dot" aria-hidden="true">
                {(i.category || i.what || '?').charAt(0).toUpperCase()}
              </span>
              <span className="grow">
                <span className="what">{i.what || 'Expense'}</span>
                <span className="meta">{[i.income ? 'Income' : null, i.category, i.time].filter(Boolean).join(' · ')}</span>
              </span>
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
        {m.items.length > 3 && (
          <button className="more press" onClick={() => setAll(!all)}>
            {all ? 'Show less' : `All ${m.items.length} today`}
          </button>
        )}
      </div>

      <div className="dock">
        {!m.text && (
          <div className="chips">
            {CHIPS.map((c) => (
              <button key={c.what} className="chip press" onMouseDown={(e) => e.preventDefault()} onClick={() => m.chip(c)}>
                {c.what} <span className="num">{formatPaise(c.paise)}</span>
              </button>
            ))}
          </div>
        )}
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
          <button className={`save press ${typing ? 'ready' : ''}`} type="submit" aria-label="Save" onMouseDown={(e) => e.preventDefault()}>
            ↑
          </button>
        </form>
      </div>
    </div>
  );
}

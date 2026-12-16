// Screen 1, "Typed line": direction B with the approved flow. Type "120 chai", press Enter.

import type { ReactElement } from 'react';
import { fit } from './fit';
import { Recent, Tabs } from './parts';
import { CHIPS, formatPaise, useKeyboard, useMock, useRoll } from './shared';

export function Typed(): ReactElement {
  const m = useMock();
  const total = useRoll(m.spent);
  const keyboard = useKeyboard();
  const typing = m.reading;
  const hero = typing ? `${typing.income ? '+' : ''}${formatPaise(typing.paise)}` : formatPaise(total);

  return (
    <div className="screen">
      <section className="hero-area" aria-live="polite">
        <p className="caption">{typing ? (typing.income ? 'Income' : 'Expense') : 'Spent today'}</p>
        <p className="hero num" style={{ fontSize: fit(hero) }}>
          {hero}
        </p>
        <p className="under">
          {m.error ? (
            <span className="error">! {m.error}</span>
          ) : typing ? (
            <span className="pill">{typing.category || 'No category'}</span>
          ) : m.logged ? (
            <span className="logged appear">✓ Today’s logged</span>
          ) : m.items.length === 0 ? (
            'Type an amount and a word'
          ) : (
            `${m.items.length} entries`
          )}
        </p>
      </section>

      <div className="scroll">
        <Recent items={m.items} fresh={m.fresh} onUndo={m.undo} />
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
            autoCorrect="off"
            autoCapitalize="none"
            enterKeyHint="done"
          />
          <button className={`save press ${typing ? 'ready' : ''}`} type="submit" aria-label="Save" onMouseDown={(e) => e.preventDefault()}>
            ↑
          </button>
        </form>
      </div>
      {!keyboard && <Tabs />}
    </div>
  );
}

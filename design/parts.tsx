// Pieces both greyscale screens share, so they differ only in how an entry is made.

import type { ReactElement } from 'react';
import { formatPaise, type Item } from './shared';

export function Recent({ items, fresh, onUndo }: { items: Item[]; fresh: number | null; onUndo: () => void }): ReactElement {
  return (
    <ul className="recent">
      {[...items].reverse().map((i) => (
        <li key={i.id} className={`item ${i.id === fresh ? 'arrive' : ''}`}>
          <span className="grow">
            <span className="what">{i.what || (i.income ? 'Income' : 'Expense')}</span>
            <span className="meta">{[i.income && i.what ? 'Income' : null, i.category, i.time].filter(Boolean).join(' · ')}</span>
          </span>
          {i.id === fresh && (
            <button className="undo press" onClick={onUndo}>
              Undo
            </button>
          )}
          <span className={`amt num ${i.income ? 'income' : ''}`}>
            {i.income ? '+' : ''}
            {formatPaise(i.paise)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Where navigation would sit. It goes nowhere in these mocks. */
export function Tabs(): ReactElement {
  return (
    <div className="tabs" aria-hidden="true">
      {['Home', 'History', 'Books', 'More'].map((t) => (
        <span key={t}>{t}</span>
      ))}
    </div>
  );
}

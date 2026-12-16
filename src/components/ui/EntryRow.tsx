import type { ReactElement } from 'react';

/**
 * One entry. The whole row opens it; Undo, on the newest row, sits above that. `amount` comes formatted and
 * signed, so income is told apart by "+" as well as colour.
 */
export function EntryRow({
  rowKey,
  title,
  meta,
  amount,
  income = false,
  arriving = false,
  onOpen,
  onUndo,
}: {
  /** Names the row to useSettle. */
  rowKey?: string | number;
  title: string;
  meta: string;
  amount: string;
  income?: boolean;
  arriving?: boolean;
  onOpen?: () => void;
  onUndo?: () => void;
}): ReactElement {
  return (
    <li className={`ui-row ${arriving ? 'ui-settle-in' : ''}`} data-key={rowKey}>
      <button type="button" className="ui-row-open" disabled={!onOpen} onClick={onOpen}>
        <span className="ui-row-title">{title}</span>
        <span className="ui-row-meta">{meta}</span>
      </button>
      {onUndo && (
        <button type="button" className="ui-btn ui-btn-link ui-row-undo" onClick={onUndo}>
          Undo
        </button>
      )}
      <span className={`ui-row-amount ${income ? 'ui-income' : ''}`}>{amount}</span>
    </li>
  );
}

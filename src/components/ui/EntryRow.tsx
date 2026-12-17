import type { ReactElement, ReactNode } from 'react';
import { Icon } from '../../app/icons';
import { useSwipeRow } from './useSwipeRow';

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
  onDelete,
  onEdit,
  icon,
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
  /** Swipe left to delete, swipe right to edit. Leave both out for a row that does not swipe. */
  onDelete?: () => void;
  onEdit?: () => void;
  /** A small picture for the row, such as its category. */
  icon?: ReactNode;
}): ReactElement {
  const swipe = useSwipeRow({ onDelete, onEdit });
  const swipeable = Boolean(onDelete || onEdit);
  return (
    <li ref={swipe.root} className={`ui-row ${arriving ? 'ui-settle-in' : ''}`} data-key={rowKey} data-swipe={swipe.active ? 'on' : undefined}>
      {swipeable && (
        <div className="ui-swipe-actions" aria-hidden={!swipe.active}>
          {onEdit && (
            <button type="button" className="ui-swipe-btn ui-swipe-edit" tabIndex={-1} onClick={() => (swipe.close(), onEdit())}>
              <Icon name="edit" size={20} />
              Edit
            </button>
          )}
          {onDelete && (
            <button ref={swipe.del} type="button" className="ui-swipe-btn ui-swipe-delete" tabIndex={-1} onClick={() => (swipe.close(), onDelete())}>
              <Icon name="trash" size={20} />
              Delete
            </button>
          )}
        </div>
      )}
      <div className="ui-row-body" ref={swipe.body} {...(swipeable ? swipe.handlers : {})}>
        {icon && <span className={`ui-row-icon ${income ? 'ui-income' : ''}`}>{icon}</span>}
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
      </div>
    </li>
  );
}

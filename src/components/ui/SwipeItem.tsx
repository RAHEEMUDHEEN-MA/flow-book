import type { ReactElement, ReactNode } from 'react';
import { Icon, type IconName } from '../../app/icons';
import { useSwipeRow } from './useSwipeRow';

/**
 * Wraps a list item so it swipes like an entry: left shows Delete, right shows the other action. For things that
 * cannot be undone there is no full-swipe delete: Delete only shows its button, and that button asks first.
 */
export function SwipeItem({
  onDelete,
  onEdit,
  editLabel = 'Edit',
  editIcon = 'edit',
  deleteLabel = 'Delete',
  children,
}: {
  onDelete?: () => void;
  onEdit?: () => void;
  editLabel?: string;
  editIcon?: IconName;
  deleteLabel?: string;
  children: ReactNode;
}): ReactElement {
  const swipe = useSwipeRow({ onDelete, onEdit, fullSwipe: false });
  return (
    <div ref={swipe.root as never} className="ui-row ui-row-flat" data-swipe={swipe.active ? 'on' : undefined}>
      <div className="ui-swipe-actions" aria-hidden={!swipe.active}>
        {onEdit && (
          <button type="button" className="ui-swipe-btn ui-swipe-edit" tabIndex={-1} onClick={() => (swipe.close(), onEdit())}>
            <Icon name={editIcon} size={20} />
            {editLabel}
          </button>
        )}
        {onDelete && (
          <button ref={swipe.del} type="button" className="ui-swipe-btn ui-swipe-delete" tabIndex={-1} onClick={() => (swipe.close(), onDelete())}>
            <Icon name="trash" size={20} />
            {deleteLabel}
          </button>
        )}
      </div>
      <div className="ui-row-body ui-row-body-item" ref={swipe.body} onDragStart={(e) => e.preventDefault()} {...swipe.handlers}>
        {children}
      </div>
    </div>
  );
}

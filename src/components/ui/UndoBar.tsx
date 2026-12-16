import type { ReactElement } from 'react';

/** For what has no row left to hold Undo: a delete. The caller decides how long it stays. */
export function UndoBar({ text, onUndo }: { text: string; onUndo: () => void }): ReactElement {
  return (
    <div className="ui-undo-bar ui-arrive" role="status">
      <span>{text}</span>
      <button type="button" className="ui-btn ui-btn-link" onClick={onUndo}>
        Undo
      </button>
    </div>
  );
}

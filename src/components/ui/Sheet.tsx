import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useKeyboard } from './useKeyboard';

/** A panel that slides up from the bottom. Closes on the backdrop, Escape or the phone's Back button. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }): ReactElement {
  const close = useRef(onClose);
  close.current = onClose;
  const panel = useRef<HTMLDivElement>(null);
  useKeyboard();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    const onPop = () => close.current();
    const before = document.activeElement as HTMLElement | null;
    // Focus the panel, not its first field: that would raise the keyboard over what you came to see.
    panel.current?.focus();
    // One history entry for the sheet, so Back closes it instead of leaving the screen.
    if (!history.state?.sheet) history.pushState({ sheet: true }, '');
    window.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onPop);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onPop);
      document.body.style.overflow = '';
      before?.focus();
      // Left for after this render: StrictMode mounts twice, and the second mount keeps the history entry.
      window.setTimeout(() => {
        if (history.state?.sheet && !document.querySelector('.ui-sheet')) history.back();
      });
    };
  }, []);
  return createPortal(
    <>
      <div className="ui-scrim" onClick={onClose} />
      <div className="ui-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel}>
        <div className="ui-grip" />
        <div className="ui-sheet-head">
          <h2>{title}</h2>
          <button type="button" className="ui-btn ui-btn-quiet" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </>,
    document.body,
  );
}

import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** A panel that slides up from the bottom. Closes on the backdrop, Escape or the phone's Back button. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }): ReactElement {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    const onPop = () => close.current();
    // One history entry for the sheet, so Back closes it instead of leaving the screen.
    if (!history.state?.sheet) history.pushState({ sheet: true }, '');
    window.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onPop);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onPop);
      document.body.style.overflow = '';
      // Left for after this render: StrictMode mounts twice, and the second mount keeps the history entry.
      window.setTimeout(() => {
        if (history.state?.sheet && !document.querySelector('.sheet')) history.back();
      });
    };
  }, []);
  return createPortal(
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="grip" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="btn ghost" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </>,
    document.body,
  );
}

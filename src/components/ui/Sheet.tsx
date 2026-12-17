import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { reducedMotion, toMs, token } from './motion';

/** Pulled down this far (a quarter of the sheet), or flicked down this fast (pixels per millisecond), it closes. */
const CLOSE_AT = 0.25;
const CLOSE_SPEED = 0.6;
/** A sheet opened by a long press appears under the finger, and lifting it lands a click on the scrim. */
const SETTLE_MS = 500;

/**
 * A panel that slides up from the bottom. It closes by swiping down, on the scrim, Escape, Close or the phone's
 * Back button. It never moves sideways, and a swipe on a field or while the panel is scrolled is left alone.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }): ReactElement {
  const close = useRef(onClose);
  close.current = onClose;
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const openedAt = useRef(Date.now());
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

  // Swipe down to close. The panel follows the finger, then either leaves or springs back.
  useEffect(() => {
    const el = panel.current;
    const back = scrim.current;
    if (!el || !back) return undefined;
    let startX = 0;
    let startY = 0;
    let startAt = 0;
    let pull = 0;
    let state: 'idle' | 'watching' | 'dragging' = 'idle';
    const ease = () => `transform ${toMs(token('--dur-sheet'), 240)}ms ${token('--ease-out') || 'ease-out'}`;

    const onStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement;
      const free = e.touches.length === 1 && el.scrollTop <= 0 && !target.closest('input, textarea, select');
      state = free ? 'watching' : 'idle';
      [startX, startY, startAt, pull] = [e.touches[0].clientX, e.touches[0].clientY, Date.now(), 0];
    };
    const onMove = (e: TouchEvent) => {
      if (state === 'idle') return;
      const dy = e.touches[0].clientY - startY;
      const dx = e.touches[0].clientX - startX;
      if (state === 'watching') {
        if (Math.abs(dx) > 8 || dy < -8) state = 'idle';
        else if (dy > 8 && dy > Math.abs(dx)) state = 'dragging';
        else return;
      }
      pull = Math.max(0, dy);
      e.preventDefault();
      el.style.transition = 'none';
      el.style.transform = `translateY(${pull}px)`;
      back.style.opacity = String(1 - Math.min(1, pull / el.offsetHeight));
    };
    const onEnd = () => {
      if (state !== 'dragging') {
        state = 'idle';
        return;
      }
      state = 'idle';
      const speed = pull / Math.max(1, Date.now() - startAt);
      const leave = pull > el.offsetHeight * CLOSE_AT || speed > CLOSE_SPEED;
      const still = reducedMotion();
      el.style.transition = still ? 'none' : ease();
      back.style.transition = still ? 'none' : `opacity ${toMs(token('--dur-sheet'), 240)}ms`;
      el.style.transform = leave ? 'translateY(100%)' : '';
      back.style.opacity = leave ? '0' : '';
      if (leave) window.setTimeout(() => close.current(), still ? 0 : toMs(token('--dur-sheet'), 240));
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  return createPortal(
    <>
      <div className="ui-scrim" ref={scrim} onClick={() => Date.now() - openedAt.current > SETTLE_MS && onClose()} />
      <div className="ui-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel} onScroll={(e) => e.currentTarget.toggleAttribute('data-scrolled', e.currentTarget.scrollTop > 4)}>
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

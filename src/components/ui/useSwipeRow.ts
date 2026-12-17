import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';

/** How far a row slides to show one action, in pixels: the button, and a gap between it and the row. */
export const REVEAL = 88;
const GAP = 12;
/** Past this share of the row's width, letting go does the delete itself. */
const COMMIT = 0.55;
/** Moved less than this (pixels) is a tap, not a swipe. */
const INTENT = 8;

type Rest = 'closed' | 'delete' | 'edit';

/** Only one row stays open at a time. */
let closeOther: (() => void) | null = null;

const restX = (rest: Rest): number => (rest === 'delete' ? -REVEAL : rest === 'edit' ? REVEAL : 0);

/**
 * Swipe a row sideways to show an action behind it, like the lists in iOS: left shows Delete, right shows Edit.
 * Pulled past half the row, Delete happens on release. The movement is written straight to the element, so a drag
 * never waits on a re-render. Vertical drags are left to the page, so scrolling still works.
 */
export function useSwipeRow({ onDelete, onEdit }: { onDelete?: () => void; onEdit?: () => void }) {
  const body = useRef<HTMLDivElement>(null);
  const del = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLLIElement>(null);
  const [rest, setRest] = useState<Rest>('closed');
  // The actions layer is shown from the start of a drag until the row has slid fully back.
  const [active, setActive] = useState(false);
  const hide = useRef(0);
  const drag = useRef<{ x0: number; y0: number; base: number; x: number; last: number; time: number; v: number; intent: '' | 'h' | 'v' } | null>(null);
  const swallow = useRef(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => void (live.current = false);
  }, []);

  const place = (x: number, animate: boolean) => {
    const el = body.current;
    if (!el) return;
    el.style.transition = animate ? 'transform 320ms cubic-bezier(0.32, 0.72, 0, 1)' : 'none';
    el.style.transform = x ? `translateX(${x}px)` : '';
    if (del.current) del.current.style.width = `${Math.max(REVEAL, -x) - GAP}px`;
    const row = root.current;
    if (row) {
      row.style.setProperty('--p', String(Math.min(1, Math.abs(x) / REVEAL)));
      row.toggleAttribute('data-armed', Boolean(onDelete) && x <= -(row.offsetWidth * COMMIT));
    }
  };

  const settle = (next: Rest) => {
    setRest(next);
    place(restX(next), true);
    window.clearTimeout(hide.current);
    if (next === 'closed') hide.current = window.setTimeout(() => live.current && setActive(false), 340);
    else {
      setActive(true);
      if (closeOther !== close) closeOther?.();
      closeOther = close;
    }
  };
  const close = () => {
    if (closeOther === close) closeOther = null;
    settle('closed');
  };

  // A tap anywhere else puts an open row back.
  useEffect(() => {
    if (rest === 'closed') return undefined;
    const away = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rest]);

  const band = (raw: number): number => {
    const extra = Math.abs(raw) - REVEAL;
    if (extra <= 0) return raw;
    // Delete follows the finger on to the full pull; Edit stiffens, since it has nowhere further to go.
    return raw < 0 ? raw : REVEAL + Math.min(extra * 0.3, 24);
  };

  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag.current = { x0: e.clientX, y0: e.clientY, base: restX(rest), x: restX(rest), last: e.clientX, time: Date.now(), v: 0, intent: '' };
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || d.intent === 'v') return;
      const dx = e.clientX - d.x0;
      const dy = e.clientY - d.y0;
      if (!d.intent) {
        if (Math.abs(dy) > INTENT && Math.abs(dy) > Math.abs(dx)) return void (d.intent = 'v');
        if (Math.abs(dx) <= INTENT || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        d.intent = 'h';
        e.currentTarget.setPointerCapture(e.pointerId);
        window.clearTimeout(hide.current);
        setActive(true);
        if (closeOther !== close) closeOther?.();
      }
      const now = Date.now();
      d.v = (e.clientX - d.last) / Math.max(1, now - d.time);
      [d.last, d.time] = [e.clientX, now];
      let raw = d.base + dx;
      if (!onDelete) raw = Math.max(0, raw);
      if (!onEdit) raw = Math.min(0, raw);
      d.x = band(raw);
      place(d.x, false);
    },
    onPointerUp: () => {
      const d = drag.current;
      drag.current = null;
      if (!d || d.intent !== 'h') return;
      // The tap that ends a swipe must not also open the row.
      swallow.current = true;
      window.setTimeout(() => (swallow.current = false), 60);
      const width = root.current?.offsetWidth ?? 320;
      if (onDelete && d.x <= -width * COMMIT) {
        place(-width, true);
        window.setTimeout(() => {
          if (!live.current) return;
          onDelete();
          // If the row is still here, bring it back rather than leave it off screen.
          window.setTimeout(() => live.current && place(0, true), 400);
        }, 220);
        setRest('closed');
        return;
      }
      let next: Rest = 'closed';
      if (Math.abs(d.v) > 0.4) next = d.v < 0 ? (d.base > 0 ? 'closed' : 'delete') : d.base < 0 ? 'closed' : 'edit';
      else next = d.x < -REVEAL / 2 ? 'delete' : d.x > REVEAL / 2 ? 'edit' : 'closed';
      if ((next === 'delete' && !onDelete) || (next === 'edit' && !onEdit)) next = 'closed';
      settle(next);
    },
    onPointerCancel: () => {
      drag.current = null;
      if (active) settle(rest);
    },
    onClickCapture: (e: MouseEvent<HTMLDivElement>) => {
      if (swallow.current) {
        e.preventDefault();
        e.stopPropagation();
      } else if (rest !== 'closed') {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    },
  };

  return { root, body, del, handlers, active, rest, close };
}

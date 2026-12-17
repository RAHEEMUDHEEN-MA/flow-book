import { useRef, type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode } from 'react';
import { nextOnTap, offsetsFor, SLOP, settle, step, type Detent } from './detents';

/**
 * A panel pulled up from the bottom of the screen, like the one in Apple Maps. It rests at three heights (peek, half,
 * full) and moves only when the handle is dragged or tapped, never by scrolling the list inside it, so it cannot move
 * while someone is reading. Position at rest comes from CSS alone (ui.css), so the first paint is already right.
 * Its container sets `--peek` (how much shows at peek) and `--panel-top`.
 */
export function Panel({
  detent,
  onDetent,
  label,
  header,
  children,
}: {
  detent: Detent;
  onDetent: (next: Detent) => void;
  label: string;
  header: ReactNode;
  children: ReactNode;
}): ReactElement {
  const panel = useRef<HTMLElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; offsets: ReturnType<typeof offsetsFor>; at: number; last: number; time: number; velocity: number; moved: boolean } | null>(null);
  const swallow = useRef(false);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const el = panel.current;
    if (!el || !probe.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const offsets = offsetsFor(el.offsetHeight, probe.current.offsetHeight);
    drag.current = { y: e.clientY, offsets, at: offsets[detent], last: e.clientY, time: Date.now(), velocity: 0, moved: false };
    el.style.transition = 'none';
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = panel.current;
    if (!d || !el) return;
    const now = Date.now();
    d.velocity = (e.clientY - d.last) / Math.max(1, now - d.time);
    [d.last, d.time] = [e.clientY, now];
    if (Math.abs(e.clientY - d.y) > SLOP) d.moved = true;
    d.at = Math.min(d.offsets.peek, Math.max(0, d.offsets[detent] + e.clientY - d.y));
    el.style.transform = `translateY(${d.at}px)`;
  };
  const up = () => {
    const d = drag.current;
    const el = panel.current;
    drag.current = null;
    if (!d || !el) return;
    // Handing the position back to CSS animates the panel from where the finger left it to where it rests.
    el.style.transition = '';
    el.style.transform = '';
    if (d.moved) {
      // The tap that ends a drag must not also count as a tap on the handle.
      swallow.current = true;
      window.setTimeout(() => (swallow.current = false));
      onDetent(settle(d.offsets, detent, d.at, d.velocity));
    }
  };
  const tap = () => {
    if (!swallow.current) onDetent(nextOnTap(detent));
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowUp') onDetent(step(detent, 'up'));
    else if (e.key === 'ArrowDown') onDetent(step(detent, 'down'));
    else return;
    e.preventDefault();
  };

  return (
    <>
      <div className="ui-panel-probe" ref={probe} aria-hidden="true" />
      <section className="ui-panel" data-detent={detent} ref={panel} aria-label={label}>
        <div
          className="ui-panel-handle"
          role="button"
          tabIndex={0}
          aria-expanded={detent !== 'peek'}
          aria-label={`${label}. ${detent === 'full' ? 'Show less' : 'Show more'}`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onClick={tap}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ' ? (e.preventDefault(), tap()) : key(e))}
        >
          <span className="ui-panel-grip" aria-hidden="true" />
          {header}
        </div>
        <div className="ui-panel-body">{children}</div>
      </section>
    </>
  );
}

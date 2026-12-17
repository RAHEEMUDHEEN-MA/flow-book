import { useRef, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from 'react';

const HOLD_MS = 450;
const MOVED_PX = 10;

/**
 * A frequent expense: the word, and its usual amount when one tap would log it. `other` is the way to a new word.
 * With `aria-pressed` it is a choice, such as a category in the edit sheet. `onHold` opens its options on a long
 * press (or a right click), and the tap that ends the press does nothing else.
 */
export function Chip({
  word,
  amount,
  other = false,
  className = '',
  icon,
  onHold,
  onClick,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { word: string; amount?: string; other?: boolean; icon?: ReactNode; onHold?: () => void }): ReactElement {
  const timer = useRef(0);
  const start = useRef({ x: 0, y: 0 });
  const held = useRef(false);
  const cancel = () => window.clearTimeout(timer.current);
  const hold = onHold
    ? {
        title: 'Hold for options',
        onPointerDown: (e: React.PointerEvent) => {
          held.current = false;
          start.current = { x: e.clientX, y: e.clientY };
          cancel();
          timer.current = window.setTimeout(() => {
            held.current = true;
            onHold();
          }, HOLD_MS);
        },
        onPointerMove: (e: React.PointerEvent) => {
          if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > MOVED_PX) cancel();
        },
        onPointerUp: cancel,
        onPointerCancel: cancel,
        onPointerLeave: cancel,
        // The press-and-hold menu of the browser would sit on top of ours.
        onContextMenu: (e: React.MouseEvent) => {
          e.preventDefault();
          cancel();
          held.current = true;
          onHold();
        },
      }
    : {};
  return (
    <button
      type="button"
      {...rest}
      {...hold}
      onClick={(e) => {
        if (held.current) {
          held.current = false;
          return;
        }
        onClick?.(e);
      }}
      className={`ui-chip ${other ? 'ui-chip-other' : ''} ${className}`}
    >
      {icon}
      <span className="ui-chip-word">{word}</span>
      {amount && <small>{amount}</small>}
    </button>
  );
}

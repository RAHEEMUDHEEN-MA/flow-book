import type { ReactElement, ReactNode } from 'react';
import { fit } from './fit';

/** The rupee sign, and a + or − before it, are drawn small and raised together, so the digits are the one big thing. */
function Money({ text }: { text: string }): ReactElement {
  const at = text.indexOf('₹');
  if (at < 0) return <>{text}</>;
  return (
    <span aria-label={text}>
      <span aria-hidden="true">
        <span className="ui-rupee">
          {text.slice(0, at)}₹
        </span>
        {text.slice(at + 1)}
      </span>
    </span>
  );
}

/**
 * The amount: today's total, or what is being typed. `value` null means not read yet, and leaves the space empty
 * so a wrong ₹0 never flashes. The line under it holds one hint, confirmation or error.
 */
export function Amount({
  caption,
  value,
  income = false,
  muted = false,
  error,
  children,
}: {
  caption: ReactNode;
  value: string | null;
  income?: boolean;
  /** The figure is a placeholder (nothing typed yet), so it is drawn faint. */
  muted?: boolean;
  error?: string;
  children?: ReactNode;
}): ReactElement {
  return (
    <section className={`ui-amount ${muted ? 'ui-amount-muted' : ''}`} aria-live="polite" aria-busy={value === null || undefined}>
      <p className="ui-amount-caption">{caption}</p>
      <p className={`ui-amount-value ${income ? 'ui-income' : ''}`} style={value === null ? undefined : { fontSize: fit(value) }}>
        {value === null ? null : <Money text={value} />}
      </p>
      <p className="ui-amount-under">{error ? <span className="ui-error">! {error}</span> : children}</p>
    </section>
  );
}

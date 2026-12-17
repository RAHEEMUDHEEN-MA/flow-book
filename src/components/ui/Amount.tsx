import type { ReactElement, ReactNode } from 'react';
import { fit } from './fit';

/**
 * The amount: today's total, or what is being typed. `value` null means not read yet, and leaves the space empty
 * so a wrong ₹0 never flashes. The line under it holds one hint, confirmation or error.
 */
export function Amount({
  caption,
  value,
  income = false,
  error,
  children,
}: {
  caption: ReactNode;
  value: string | null;
  income?: boolean;
  error?: string;
  children?: ReactNode;
}): ReactElement {
  return (
    <section className="ui-amount" aria-live="polite" aria-busy={value === null || undefined}>
      <p className="ui-amount-caption">{caption}</p>
      <p className={`ui-amount-value ${income ? 'ui-income' : ''}`} style={value === null ? undefined : { fontSize: fit(value) }}>
        {value}
      </p>
      <p className="ui-amount-under">{error ? <span className="ui-error">! {error}</span> : children}</p>
    </section>
  );
}

import type { ButtonHTMLAttributes, ReactElement } from 'react';

export type ButtonKind = 'primary' | 'quiet' | 'danger' | 'link';

/** `loading` keeps the label, adds a spinner and takes no presses. */
export function Button({
  kind = 'quiet',
  block = false,
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: ButtonKind; block?: boolean; loading?: boolean }): ReactElement {
  return (
    <button
      {...rest}
      type={type}
      className={`ui-btn ui-btn-${kind} ${block ? 'ui-block' : ''} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <span className="ui-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

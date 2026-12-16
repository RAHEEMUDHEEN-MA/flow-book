import type { ReactElement, ReactNode } from 'react';

/** One line about backup or storage. It never blocks logging. `busy` shows a spinner. */
export function Status({
  tone = 'info',
  busy = false,
  children,
  action,
}: {
  tone?: 'info' | 'error';
  busy?: boolean;
  children: ReactNode;
  action?: ReactNode;
}): ReactElement {
  return (
    <div className={`ui-status ${tone === 'error' ? 'ui-status-error' : ''}`} role={tone === 'error' ? 'alert' : 'status'}>
      {busy ? <span className="ui-spinner" aria-hidden="true" /> : <span aria-hidden="true">{tone === 'error' ? '!' : '○'}</span>}
      <span className="ui-status-text">{children}</span>
      {action}
    </div>
  );
}

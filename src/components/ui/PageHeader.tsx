import type { ReactElement } from 'react';
import { Icon } from '../../app/icons';

/**
 * The top of a screen: a large title, and above it, when there is somewhere to go back to or one thing to do here,
 * a line with a text link on each side (the way iOS does it, so neither competes with the title).
 */
export function PageHeader({ title, back, action }: { title: string; back?: { href: string; label: string }; action?: { label: string; onClick: () => void } }): ReactElement {
  return (
    <header className="ui-page-head">
      {(back || action) && (
        <div className="ui-page-nav">
          {back ? (
            <a className="ui-nav-link" href={back.href}>
              <Icon name="back" size={20} />
              {back.label}
            </a>
          ) : (
            <span />
          )}
          {action && (
            <button type="button" className="ui-nav-link" onClick={action.onClick}>
              {action.label}
            </button>
          )}
        </div>
      )}
      <h1>{title}</h1>
    </header>
  );
}

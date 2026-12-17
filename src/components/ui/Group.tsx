import type { ReactElement, ReactNode } from 'react';
import { Icon, type IconName } from '../../app/icons';

/**
 * A titled set of rows on one white surface, divided by hairlines: the grouping of iOS Settings. Use it for anything
 * that is a list of related things; a lone card with a title, a line and a button is a Group with one row.
 */
export function Group({ title, footer, children }: { title?: string; footer?: ReactNode; children: ReactNode }): ReactElement {
  return (
    <section className="ui-group">
      {title && <h2 className="ui-group-title">{title}</h2>}
      <div className="ui-group-body">{children}</div>
      {footer && <p className="ui-group-foot">{footer}</p>}
    </section>
  );
}

/** Free content inside a Group, such as a control or a paragraph, with the same inset as a row. */
export function GroupPad({ children }: { children: ReactNode }): ReactElement {
  return <div className="ui-group-pad">{children}</div>;
}

/**
 * One row of a Group: a label with an optional line under it, and a value or chevron on the right. With `href` or
 * `onClick` the whole row is the tap target. `tone` colours the label: accent for an action, danger for deleting.
 */
export function Item({
  label,
  strong = false,
  detail,
  value,
  icon,
  chevron = false,
  tone = 'default',
  busy = false,
  disabled = false,
  href,
  onClick,
}: {
  label: ReactNode;
  /** A name, such as a book or an account, rather than an action. */
  strong?: boolean;
  detail?: ReactNode;
  value?: ReactNode;
  /** Shown on the right, after the value. */
  icon?: IconName;
  chevron?: boolean;
  tone?: 'default' | 'accent' | 'danger';
  busy?: boolean;
  disabled?: boolean;
  href?: string;
  onClick?: () => void;
}): ReactElement {
  const className = `ui-item ui-item-${tone} ${href || onClick ? 'ui-item-tap' : ''}`;
  const body = (
    <>
      <span className="ui-item-text">
        <span className={`ui-item-label ${strong ? 'ui-item-strong' : ''}`}>{label}</span>
        {detail && <span className="ui-item-detail">{detail}</span>}
      </span>
      {value && <span className="ui-item-value">{value}</span>}
      {busy ? <span className="ui-spinner" aria-hidden="true" /> : icon && <Icon name={icon} size={20} />}
      {chevron && <Icon name="chevron" size={18} />}
    </>
  );
  if (href) return <a className={className} href={href}>{body}</a>;
  if (onClick) return <button type="button" className={className} onClick={onClick} disabled={disabled} aria-busy={busy || undefined}>{body}</button>;
  return <div className={className}>{body}</div>;
}

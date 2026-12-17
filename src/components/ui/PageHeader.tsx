import { useEffect, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../app/icons';

/**
 * The top of a screen: a large title, and above it, when there is somewhere to go back to or one thing to do here,
 * a line with a text link on each side (the way iOS does it, so neither competes with the title).
 * Once the large title has scrolled out of sight, a glass bar holds a small copy of it, with the same links, so you
 * still know where you are. It is the one place on a page where content passes under something.
 */
export function PageHeader({ title, back, action }: { title: string; back?: { href: string; label: string }; action?: { label: string; onClick: () => void } }): ReactElement {
  const title_ = useRef<HTMLHeadingElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const el = title_.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const seen = new IntersectionObserver(([entry]) => setCompact(!entry.isIntersecting && entry.boundingClientRect.top < 0), { threshold: 0 });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const links = (
    <>
      {back ? (
        <a className="ui-nav-link" href={back.href} tabIndex={compact ? 0 : -1}>
          <Icon name="back" size={20} />
          {back.label}
        </a>
      ) : (
        <span />
      )}
      <span className="ui-navbar-title">{title}</span>
      {action ? (
        <button type="button" className="ui-nav-link" onClick={action.onClick} tabIndex={compact ? 0 : -1}>
          {action.label}
        </button>
      ) : (
        <span />
      )}
    </>
  );
  return (
    <header className="ui-page-head">
      {createPortal(
        <div className="ui-navbar" data-show={compact || undefined} aria-hidden={!compact || undefined}>
          <div className="ui-navbar-in">{links}</div>
        </div>,
        document.body,
      )}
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
      <h1 ref={title_}>{title}</h1>
    </header>
  );
}

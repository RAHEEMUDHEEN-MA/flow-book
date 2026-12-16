import type { ReactElement } from 'react';

export function EmptyState({ title, hint }: { title: string; hint?: string }): ReactElement {
  return (
    <div className="ui-empty">
      <p>{title}</p>
      {hint && <p className="ui-empty-hint">{hint}</p>}
    </div>
  );
}

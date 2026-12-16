import type { ReactElement } from 'react';

/** The heading of a day's rows. `spent` null means not read yet. */
export function DayTotal({ label, spent, income }: { label: string; spent: string | null; income?: string }): ReactElement {
  return (
    <h2 className="ui-day">
      <span>{label}</span>
      <span className="ui-day-sums">
        {income && <span className="ui-income">+{income}</span>}
        <span>{spent === null ? '' : `${spent} spent`}</span>
      </span>
    </h2>
  );
}

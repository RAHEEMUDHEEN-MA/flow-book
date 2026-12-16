import { describe, expect, it } from 'vitest';
import { frequentExpenses } from './frequent';
import type { Entry } from './store/store';

const entry = (description: string, amountPaise: number, occurredAt: number, type: Entry['type'] = 'expense') =>
  ({ description, amountPaise, occurredAt, type }) as Entry;

describe('frequentExpenses', () => {
  it('lists repeats only, most used first, ignoring case', () => {
    const chips = frequentExpenses([
      entry('milk', 3000, 1),
      entry('milk', 3000, 2),
      entry('chai', 1200, 3),
      entry('Chai', 1200, 4),
      entry('chai', 1200, 5),
      entry('rent', 500000, 6),
      entry('salary', 100, 7, 'income'),
      entry('salary', 100, 8, 'income'),
    ]);
    expect(chips).toEqual([
      { description: 'chai', amountPaise: 1200 },
      { description: 'milk', amountPaise: 3000 },
    ]);
  });
});

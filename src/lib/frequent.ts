import type { Entry } from './store/store';

export interface Chip {
  description: string;
  amountPaise: number;
}

/** Expenses typed at least twice with the same words and amount, most used first. */
export const frequentExpenses = (entries: Entry[], limit = 4): Chip[] => {
  const seen = new Map<string, Chip & { uses: number; last: number }>();
  for (const e of entries) {
    if (e.type !== 'expense' || !e.description) continue;
    const key = `${e.description.toLowerCase()}|${e.amountPaise}`;
    const found = seen.get(key);
    if (found) {
      found.uses += 1;
      found.last = Math.max(found.last, e.occurredAt);
    } else {
      seen.set(key, { description: e.description, amountPaise: e.amountPaise, uses: 1, last: e.occurredAt });
    }
  }
  return [...seen.values()]
    .filter((c) => c.uses > 1)
    .sort((a, b) => b.uses - a.uses || b.last - a.last)
    .slice(0, limit)
    .map(({ description, amountPaise }) => ({ description, amountPaise }));
};

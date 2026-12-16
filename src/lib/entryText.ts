import { formatPaise } from './money';
import type { Entry } from './store/store';

export const signed = (e: { type: Entry['type']; amountPaise: number }) => `${e.type === 'income' ? '+' : ''}${formatPaise(e.amountPaise)}`;

export const label = (e: Entry) => e.description || (e.type === 'income' ? 'Income' : 'Expense');

export const totals = (entries: Entry[]) => {
  let income = 0;
  let expense = 0;
  for (const e of entries) {
    if (e.type === 'income') income += e.amountPaise;
    else expense += e.amountPaise;
  }
  return { income, expense, net: income - expense };
};

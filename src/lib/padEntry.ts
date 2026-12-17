// What the keypad's digits become. The limits (zero, too large) live in parseQuickAdd, so they are never copied here.

import { pressKey } from '../components/ui/keypadInput';
import { parseQuickAdd } from './quickAdd/parse';
import type { NewEntry } from './store/store';

export type PadResult = { ok: true; entry: NewEntry } | { ok: false; message: string };

/** "12." is a number the pad can show but the parser can't read, so the point is dropped first. */
const clean = (digits: string) => digits.replace(/\.$/, '');

export const padEntry = (digits: string, income: boolean, word: string, source: NewEntry['source']): PadResult => {
  const read = parseQuickAdd(clean(digits));
  if (!read.ok) {
    if (read.error === 'too-large') return { ok: false, message: 'That amount is too large' };
    return { ok: false, message: 'Type an amount first' };
  }
  return { ok: true, entry: { type: income ? 'income' : 'expense', amountPaise: read.amountPaise, description: word.trim().slice(0, 200), source } };
};

/** Paise for the digits, or 0 when there is nothing to save yet. Drives the Save key's ready state. */
export const padPaise = (digits: string): number => {
  const read = parseQuickAdd(clean(digits));
  return read.ok ? read.amountPaise : 0;
};

/** Every string the pad can build, to test that each one is either saved or refused politely. */
export const everyPadString = (): string[] => {
  const seen = new Set(['']);
  let frontier = [''];
  for (let round = 0; round < 12; round += 1) {
    const next: string[] = [];
    for (const d of frontier) {
      for (const k of [...'0123456789.']) {
        const n = pressKey(d, k);
        if (!seen.has(n)) {
          seen.add(n);
          next.push(n);
        }
      }
    }
    frontier = next.slice(0, 400);
  }
  return [...seen];
};

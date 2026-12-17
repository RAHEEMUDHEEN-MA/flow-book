import type { Entry } from './store/store';

export interface WordChip {
  word: string;
  /** What this word usually costs, or null when nothing has been logged with it. */
  amountPaise: number | null;
}

const LONGEST = 16;
const DAY_MS = 86_400_000;
/** A use counts half as much for every month it is in the past, so what you do now outranks what you did long ago. */
const HALF_LIFE_DAYS = 30;
/** A use within this many hours of the same time of day counts half as much again: chai in the morning, lunch at noon. */
const NEAR_HOURS = 2;
/** When the amount on the pad is one this word has cost before, it is much likelier to be the one. */
const SAME_AMOUNT_BOOST = 4;

const hourOf = (ms: number): number => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(ms));

const hoursApart = (a: number, b: number): number => {
  const d = Math.abs(a - b);
  return Math.min(d, 24 - d);
};

/**
 * The words to offer, from what this person has logged and nothing else: every word used before, best first.
 * Best is how often, how recently, and at about this time of day; and when an amount is already on the pad,
 * the words that have cost exactly that come first. Each carries its usual amount: the one paid most, counting
 * newer payments for more. `income` picks the words used on income instead of expenses.
 */
export const frequentWords = (
  entries: Entry[],
  { income = false, paise = 0, now = Date.now(), limit = 5 }: { income?: boolean; paise?: number; now?: number; limit?: number } = {},
): WordChip[] => {
  const hour = hourOf(now);
  const words = new Map<string, { word: string; score: number; last: number; amounts: Map<number, number> }>();
  for (const e of entries) {
    const word = e.description.trim();
    if ((e.type === 'income') !== income || !word || word.length > LONGEST || e.deletedAt) continue;
    const key = word.toLowerCase();
    const w = words.get(key) ?? { word, score: 0, last: 0, amounts: new Map() };
    const age = Math.max(0, now - e.occurredAt) / DAY_MS;
    const weight = 0.5 ** (age / HALF_LIFE_DAYS);
    const nearTime = hoursApart(hourOf(e.occurredAt), hour) <= NEAR_HOURS;
    w.score += weight * (nearTime ? 1.5 : 1);
    if (e.occurredAt >= w.last) {
      w.last = e.occurredAt;
      w.word = word;
    }
    w.amounts.set(e.amountPaise, (w.amounts.get(e.amountPaise) ?? 0) + weight);
    words.set(key, w);
  }
  return [...words.values()]
    .map((w) => ({ ...w, score: w.score * (paise > 0 && w.amounts.has(paise) ? SAME_AMOUNT_BOOST : 1) }))
    .sort((a, b) => b.score - a.score || b.last - a.last)
    .slice(0, limit)
    .map((w) => ({ word: w.word, amountPaise: [...w.amounts.entries()].sort((x, y) => y[1] - x[1])[0][0] }));
};

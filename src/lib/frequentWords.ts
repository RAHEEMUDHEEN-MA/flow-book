import { EMPTY_PREFS, wordKey, type ChipPrefs } from './chipPrefs';
import type { Entry } from './store/store';

export interface WordChip {
  word: string;
  /** What this word usually costs, or null when nothing has been logged with it. */
  amountPaise: number | null;
}

/** Offered, with no amount, to fill places the person's own words have not filled yet. */
export const STARTER_WORDS = ['chai', 'bus', 'lunch', 'auto', 'milk'];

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
 * The words to offer. First the ones the person pinned; then every word they have used, best first;
 * then, only for places still empty, the starter words. Removed words are left out.
 * Best is how often, how recently, and at about this time of day; and when an amount is already on the pad,
 * the words that have cost exactly that come first. Each carries its usual amount: the one paid most, counting
 * newer payments for more. `income` picks the words used on income instead of expenses.
 */
export const frequentWords = (
  entries: Entry[],
  { income = false, paise = 0, now = Date.now(), limit = 5, prefs = EMPTY_PREFS }: { income?: boolean; paise?: number; now?: number; limit?: number; prefs?: ChipPrefs } = {},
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
  const usual = (key: string, amounts: Map<number, number>) => prefs.amounts[key] ?? [...amounts.entries()].sort((x, y) => y[1] - x[1])[0][0];
  const own: Array<WordChip & { key: string }> = [...words.values()]
    .filter((w) => !prefs.hidden.includes(wordKey(w.word)))
    .map((w) => ({ ...w, score: w.score * (paise > 0 && w.amounts.has(paise) ? SAME_AMOUNT_BOOST : 1) }))
    .sort((a, b) => b.score - a.score || b.last - a.last)
    .map((w) => ({ key: wordKey(w.word), word: w.word, amountPaise: usual(wordKey(w.word), w.amounts) }));
  const starters: Array<WordChip & { key: string }> = income
    ? []
    : STARTER_WORDS.filter((w) => !prefs.hidden.includes(w) && !words.has(w)).map((w) => ({ key: w, word: w, amountPaise: prefs.amounts[w] ?? null }));
  const all = [...own, ...starters];
  const pinned = prefs.pinned.flatMap((key) => all.find((c) => c.key === key) ?? []);
  return [...pinned, ...all.filter((c) => !prefs.pinned.includes(c.key))].slice(0, limit).map(({ word, amountPaise }) => ({ word, amountPaise }));
};

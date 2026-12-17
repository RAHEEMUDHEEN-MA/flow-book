import type { Entry } from './store/store';

export interface WordChip {
  word: string;
  /** What this word usually costs, or null when nothing has been logged with it. */
  amountPaise: number | null;
}

/** Shown until the person's own words take their places. No amounts: nothing is known about them yet. */
export const STARTER_WORDS = ['chai', 'bus', 'lunch', 'auto', 'milk'];

const LONGEST = 16;

/**
 * The words used most, each with its usual amount: the one most often paid for it, the newest of those if tied.
 * A word counts once it has been used twice. Empty places are filled from the starter list.
 */
export const frequentWords = (entries: Entry[], limit = 5): WordChip[] => {
  const words = new Map<string, { word: string; uses: number; last: number; amounts: Map<number, { n: number; last: number }> }>();
  for (const e of entries) {
    const word = e.description.trim();
    if (e.type !== 'expense' || !word || word.length > LONGEST || e.deletedAt) continue;
    const key = word.toLowerCase();
    const w = words.get(key) ?? { word, uses: 0, last: 0, amounts: new Map() };
    w.uses += 1;
    if (e.occurredAt >= w.last) {
      w.last = e.occurredAt;
      w.word = word;
    }
    const a = w.amounts.get(e.amountPaise) ?? { n: 0, last: 0 };
    a.n += 1;
    a.last = Math.max(a.last, e.occurredAt);
    w.amounts.set(e.amountPaise, a);
    words.set(key, w);
  }
  const chips: WordChip[] = [...words.values()]
    .filter((w) => w.uses > 1)
    .sort((a, b) => b.uses - a.uses || b.last - a.last)
    .map((w) => ({ word: w.word, amountPaise: [...w.amounts.entries()].sort((x, y) => y[1].n - x[1].n || y[1].last - x[1].last)[0][0] }));
  const taken = new Set(chips.map((c) => c.word.toLowerCase()));
  for (const word of STARTER_WORDS) {
    if (!taken.has(word)) chips.push({ word, amountPaise: null });
  }
  return chips.slice(0, limit);
};

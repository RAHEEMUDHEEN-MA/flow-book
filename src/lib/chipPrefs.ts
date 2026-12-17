// What a person has told the word chips, kept on this phone only (it is a preference, not an entry, so it is not synced).

export interface ChipPrefs {
  /** Lower-case words the person removed from the chips. */
  hidden: string[];
  /** Lower-case words kept at the front, in the order pinned. */
  pinned: string[];
  /** A word's usual amount, set by the person, in paise. */
  amounts: Record<string, number>;
}

export const EMPTY_PREFS: ChipPrefs = { hidden: [], pinned: [], amounts: {} };

export const wordKey = (word: string): string => word.trim().toLowerCase();

const without = (list: string[], key: string) => list.filter((w) => w !== key);
const omit = (amounts: Record<string, number>, key: string) => Object.fromEntries(Object.entries(amounts).filter(([k]) => k !== key));

export const pin = (p: ChipPrefs, word: string): ChipPrefs => ({ ...p, hidden: without(p.hidden, wordKey(word)), pinned: [...without(p.pinned, wordKey(word)), wordKey(word)] });
export const unpin = (p: ChipPrefs, word: string): ChipPrefs => ({ ...p, pinned: without(p.pinned, wordKey(word)) });
/** Removing a word also unpins it and forgets its set amount. */
export const hide = (p: ChipPrefs, word: string): ChipPrefs => {
  return { hidden: [...without(p.hidden, wordKey(word)), wordKey(word)], pinned: without(p.pinned, wordKey(word)), amounts: omit(p.amounts, wordKey(word)) };
};
/** Logging a removed word again brings it back. */
export const unhide = (p: ChipPrefs, word: string): ChipPrefs => (p.hidden.includes(wordKey(word)) ? { ...p, hidden: without(p.hidden, wordKey(word)) } : p);
export const setAmount = (p: ChipPrefs, word: string, paise: number): ChipPrefs => ({ ...p, amounts: { ...p.amounts, [wordKey(word)]: paise } });
export const clearAmount = (p: ChipPrefs, word: string): ChipPrefs => ({ ...p, amounts: omit(p.amounts, wordKey(word)) });

const KEY = 'flowbook.chips';

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 200) : []);

/** Whatever is stored, made safe: a damaged value gives empty preferences, never an error. */
export const readPrefs = (raw: string | null): ChipPrefs => {
  try {
    const v = JSON.parse(raw ?? 'null') as Partial<Record<keyof ChipPrefs, unknown>> | null;
    if (!v || typeof v !== 'object') return EMPTY_PREFS;
    const amounts: Record<string, number> = {};
    if (v.amounts && typeof v.amounts === 'object') {
      for (const [k, n] of Object.entries(v.amounts)) if (typeof n === 'number' && Number.isSafeInteger(n) && n > 0) amounts[k] = n;
    }
    return { hidden: strings(v.hidden), pinned: strings(v.pinned), amounts };
  } catch {
    return EMPTY_PREFS;
  }
};

export const loadPrefs = (): ChipPrefs => {
  try {
    return readPrefs(localStorage.getItem(KEY));
  } catch {
    return EMPTY_PREFS;
  }
};

export const savePrefs = (p: ChipPrefs): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Storage full or blocked: the choice lasts until the app is closed, which is all that can be done.
  }
};

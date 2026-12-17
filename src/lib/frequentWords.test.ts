import { describe, expect, it } from 'vitest';
import { EMPTY_PREFS, hide, pin, setAmount } from './chipPrefs';
import { frequentWords, STARTER_WORDS } from './frequentWords';
import type { Entry } from './store/store';

// 10:00 India time on a fixed day, so "time of day" is the same wherever the tests run.
const NOW = Date.parse('2026-12-17T10:00:00+05:30');
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
let n = 0;
const e = (description: string, amountPaise: number, ago = 0, type: Entry['type'] = 'expense'): Entry => ({
  clientId: `e${++n}`, bookId: 'b', type, amountPaise, occurredAt: NOW - ago, description, note: '', tags: [], source: 'quick', updatedAt: 0, deletedAt: null,
});
const words = (entries: Entry[], o = {}) => frequentWords(entries, { now: NOW, ...o }).map((c) => c.word);

describe('frequentWords', () => {
  it('offers the starter words, with no amounts, to a new person', () => {
    expect(frequentWords([], { now: NOW })).toEqual(STARTER_WORDS.map((word) => ({ word, amountPaise: null })));
  });
  it('offers a word after one use, with its amount, ahead of the starters', () => {
    expect(frequentWords([e('cig', 2500), e('chai', 1500, HOUR)], { now: NOW })).toEqual([
      { word: 'cig', amountPaise: 2500 },
      { word: 'chai', amountPaise: 1500 },
      { word: 'bus', amountPaise: null },
      { word: 'lunch', amountPaise: null },
      { word: 'auto', amountPaise: null },
    ]);
  });
  it('puts the word used more often first', () => {
    expect(words([e('rent', 100, 2 * DAY), e('tea', 100, DAY), e('tea', 100, 2 * DAY), e('tea', 100, 3 * DAY)])[0]).toBe('tea');
  });
  it('lets a recent habit beat an old one', () => {
    const old = [1, 2, 3].map((i) => e('lunch', 100, (100 + i) * DAY));
    expect(words([...old, e('chai', 100, DAY), e('chai', 100, 2 * DAY)])[0]).toBe('chai');
  });
  it('prefers what is bought at about this time of day', () => {
    const morning = e('chai', 100, 3 * DAY); // 10:00, three days ago
    const night = e('dinner', 100, 3 * DAY + 10 * HOUR); // midnight
    expect(words([night, morning])[0]).toBe('chai');
  });
  it('puts words that have cost the typed amount first', () => {
    const list = [e('chai', 1500, DAY), e('chai', 1500, 2 * DAY), e('bus', 4000, 3 * DAY)];
    expect(words(list, { paise: 4000 })[0]).toBe('bus');
    expect(words(list)[0]).toBe('chai');
  });
  it('knows the usual amount, newer payments counting for more', () => {
    const list = [e('bus', 3000, 90 * DAY), e('bus', 3000, 80 * DAY), e('bus', 4000, DAY)];
    expect(frequentWords(list, { now: NOW })[0].amountPaise).toBe(4000);
  });
  it('is not split by capital letters', () => {
    expect(words([e('Tea', 100, DAY), e('tea', 100, 2 * DAY)]).filter((w) => w.toLowerCase() === 'tea')).toHaveLength(1);
  });
  it('keeps income and expense words apart', () => {
    const list = [e('Balance', 20000, 0, 'income'), e('chai', 1500)];
    expect(words(list, { income: true })).toEqual(['Balance']);
    expect(words(list).slice(0, 1)).toEqual(['chai']);
  });
  it('ignores deleted entries and long sentences', () => {
    const gone = { ...e('x', 100), deletedAt: 5 };
    expect(words([gone, e('a very long description here', 1)])).toEqual(STARTER_WORDS);
  });
  it('does not repeat a starter word the person has used', () => {
    const out = words([e('Chai', 100)]);
    expect(out.filter((w) => w.toLowerCase() === 'chai')).toHaveLength(1);
  });
  it('puts pinned words first, even a starter nobody has used', () => {
    expect(words([e('chai', 100)], { prefs: pin(EMPTY_PREFS, 'milk') })[0]).toBe('milk');
  });
  it('leaves out removed words, a starter or one the person used', () => {
    const prefs = hide(hide(EMPTY_PREFS, 'bus'), 'chai');
    const out = words([e('chai', 100), e('cig', 100)], { prefs });
    expect(out).not.toContain('bus');
    expect(out.map((w) => w.toLowerCase())).not.toContain('chai');
    expect(out).toContain('cig');
  });
  it('uses an amount the person set over the one they paid', () => {
    const prefs = setAmount(setAmount(EMPTY_PREFS, 'chai', 1000), 'milk', 3000);
    const out = frequentWords([e('chai', 1500)], { now: NOW, prefs });
    expect(out.find((c) => c.word === 'chai')?.amountPaise).toBe(1000);
    expect(out.find((c) => c.word === 'milk')?.amountPaise).toBe(3000);
  });
  it('stops at the limit', () => {
    expect(words(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((w) => e(w, 100)))).toHaveLength(5);
  });
});

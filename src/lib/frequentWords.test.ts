import { describe, expect, it } from 'vitest';
import { frequentWords } from './frequentWords';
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
  it('offers nothing a person has not logged', () => {
    expect(frequentWords([], { now: NOW })).toEqual([]);
  });
  it('offers a word after one use, with its amount', () => {
    expect(frequentWords([e('cig', 2500), e('chai', 1500, HOUR)], { now: NOW })).toEqual([
      { word: 'cig', amountPaise: 2500 },
      { word: 'chai', amountPaise: 1500 },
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
    expect(frequentWords([e('Tea', 100, DAY), e('tea', 100, 2 * DAY)], { now: NOW })).toHaveLength(1);
  });
  it('keeps income and expense words apart', () => {
    const list = [e('Balance', 20000, 0, 'income'), e('chai', 1500)];
    expect(words(list, { income: true })).toEqual(['Balance']);
    expect(words(list)).toEqual(['chai']);
  });
  it('ignores deleted entries and long sentences', () => {
    const gone = { ...e('x', 100), deletedAt: 5 };
    expect(words([gone, e('a very long description here', 1)])).toEqual([]);
  });
  it('stops at the limit', () => {
    expect(words(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((w) => e(w, 100)))).toHaveLength(5);
  });
});

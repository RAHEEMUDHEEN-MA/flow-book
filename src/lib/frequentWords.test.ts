import { describe, expect, it } from 'vitest';
import { frequentWords, STARTER_WORDS } from './frequentWords';
import type { Entry } from './store/store';

let n = 0;
const e = (description: string, amountPaise: number, occurredAt = ++n, type: Entry['type'] = 'expense'): Entry => ({
  clientId: `e${++n}`, bookId: 'b', type, amountPaise, occurredAt, description, note: '', tags: [], source: 'quick', updatedAt: 0, deletedAt: null,
});

describe('frequentWords', () => {
  it('starts with the starter words and no amounts', () => {
    expect(frequentWords([])).toEqual(STARTER_WORDS.map((word) => ({ word, amountPaise: null })));
  });
  it('puts used words first, with their usual amount', () => {
    const out = frequentWords([e('Tea', 1500), e('tea', 2000), e('tea', 2000), e('rent', 100000)]);
    expect(out[0]).toEqual({ word: 'tea', amountPaise: 2000 });
    expect(out).toHaveLength(5);
    expect(out.some((c) => c.word === 'rent')).toBe(false); // used once
  });
  it('does not repeat a starter word in another case', () => {
    const out = frequentWords([e('Chai', 1200), e('chai', 1200)]);
    expect(out.filter((c) => c.word.toLowerCase() === 'chai')).toHaveLength(1);
    expect(out[0].amountPaise).toBe(1200);
  });
  it('breaks a tie on amount by the newest', () => {
    const out = frequentWords([e('bus', 3000, 1), e('bus', 4000, 2)]);
    expect(out[0].amountPaise).toBe(4000);
  });
  it('ignores income, deleted entries and long sentences', () => {
    const gone = { ...e('x', 100), deletedAt: 5 };
    const out = frequentWords([e('salary', 5, 1, 'income'), e('salary', 5, 2, 'income'), gone, { ...gone }, e('a very long description here', 1), e('a very long description here', 1)]);
    expect(out.map((c) => c.word)).toEqual(STARTER_WORDS);
  });
});

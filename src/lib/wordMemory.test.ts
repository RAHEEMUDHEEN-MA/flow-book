import { describe, expect, it } from 'vitest';
import { learn, parseTags, suggestTags, wordsOf, type WordRule } from './wordMemory';

const rules = (list: WordRule[]) => new Map(list.map((r) => [r.word, r]));

describe('word memory', () => {
  it('takes words, not numbers, in any script', () => {
    expect(wordsOf('Masala chai 2 cups a 500ml')).toEqual(['masala', 'chai', 'cups']);
    expect(wordsOf('ചായ')).toEqual(['ചായ']);
  });

  it('reads typed tags', () => {
    expect(parseTags('Food, travel  #food')).toEqual(['food', 'travel']);
  });

  it('suggests a learned tag for a later entry', () => {
    const known = rules(learn('chai', ['food'], new Map(), 1));
    expect(suggestTags('evening Chai', known)).toEqual(['food']);
    expect(suggestTags('petrol', known)).toEqual([]);
  });

  it('a correction replaces what was remembered, and clearing forgets', () => {
    let known = rules(learn('chai', ['food'], new Map(), 1));
    known = rules(learn('chai', ['drinks'], known, 2));
    expect(suggestTags('chai', known)).toEqual(['drinks']);
    known = rules(learn('chai', [], known, 3));
    expect(suggestTags('chai', known)).toEqual([]);
  });

  it('saves nothing for an untagged word it never knew', () => {
    expect(learn('chai', [], new Map(), 1)).toEqual([]);
  });
});

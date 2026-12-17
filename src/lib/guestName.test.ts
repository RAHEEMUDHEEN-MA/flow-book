import { describe, expect, it } from 'vitest';
import { suggestName } from './guestName';

describe('suggestName', () => {
  it('makes a word, a word and two digits', () => {
    for (let i = 0; i < 200; i++) expect(suggestName()).toMatch(/^[a-z]+-[a-z]+-[1-9][0-9]$/);
  });
  it('is the same for the same dice, and varies', () => {
    expect(suggestName(() => 0)).toBe('swift-otter-10');
    expect(new Set(Array.from({ length: 30 }, () => suggestName())).size).toBeGreaterThan(10);
  });
});

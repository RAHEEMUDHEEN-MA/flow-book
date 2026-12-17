import { describe, expect, it } from 'vitest';
import { categoryOf, categoryOfWord } from './category';

const entry = (description: string, tags: string[] = [], type: 'expense' | 'income' = 'expense') => ({ type, description, tags });

describe('categoryOf', () => {
  it('knows the everyday words', () => {
    expect(categoryOf(entry('chai'))).toBe('Food');
    expect(categoryOf(entry('Bus'))).toBe('Travel');
    expect(categoryOf(entry('milk'))).toBe('Groceries');
    expect(categoryOf(entry('rent'))).toBe('Home');
    expect(categoryOf(entry('electricity'))).toBe('Bills');
  });

  it('finds the word inside a longer description', () => {
    expect(categoryOf(entry('chai 2 cups'))).toBe('Food');
    expect(categoryOf(entry('auto to station'))).toBe('Travel');
  });

  it('prefers the person’s own tag over the words', () => {
    expect(categoryOf(entry('chai', ['travel']))).toBe('Travel');
    expect(categoryOf(entry('thing', ['Groceries']))).toBe('Groceries');
  });

  it('gives money in with no known word the income icon, and unknown spending a plain one', () => {
    expect(categoryOf(entry('gift', [], 'income'))).toBe('Income');
    expect(categoryOf(entry('cig'))).toBe('Other');
    expect(categoryOf(entry(''))).toBe('Other');
  });

  it('reads Malayalam and other scripts without failing', () => {
    expect(categoryOf(entry('ചായ'))).toBe('Other');
    expect(categoryOfWord('tea')).toBe('Food');
  });
});

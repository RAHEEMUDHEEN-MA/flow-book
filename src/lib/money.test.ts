import { describe, expect, it } from 'vitest';
import { formatPaise, paiseToInput } from './money';
import { parseQuickAdd } from './quickAdd/parse';

describe('formatPaise', () => {
  it.each([
    [0, '₹0'],
    [12000, '₹120'],
    [9950, '₹99.50'],
    [5, '₹0.05'],
    [12000000, '₹1,20,000'],
    [-12000, '−₹120'],
  ])('%i → %s', (paise, text) => {
    expect(formatPaise(paise)).toBe(text);
  });
});

describe('paiseToInput', () => {
  it.each([1, 29, 1999, 12000, 12000050])('%i reads back as the same amount', (paise) => {
    expect(parseQuickAdd(paiseToInput(paise))).toMatchObject({ ok: true, amountPaise: paise });
  });
});

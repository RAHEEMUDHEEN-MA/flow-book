import { describe, expect, it } from 'vitest';
import { pressKey } from './keypadInput';

const type = (keys: string[]) => keys.reduce(pressKey, '');

describe('pressKey', () => {
  it('builds an amount', () => expect(type(['1', '2', '0'])).toBe('120'));
  it('starts a decimal with 0', () => expect(type(['.', '5'])).toBe('0.5'));
  it('takes one point and two decimals', () => expect(type(['9', '.', '.', '5', '0', '7'])).toBe('9.50'));
  it('replaces a leading zero', () => expect(type(['0', '0', '7'])).toBe('7'));
  it('stops at nine digits of rupees', () => expect(type([...'1234567890'])).toBe('123456789'));
  it('deletes the last key', () => expect(type(['1', '2', 'back'])).toBe('1'));
  it('deletes nothing from nothing', () => expect(type(['back'])).toBe(''));
});

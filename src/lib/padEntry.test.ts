import { describe, expect, it } from 'vitest';
import { everyPadString, padEntry, padPaise } from './padEntry';

describe('padEntry', () => {
  it('turns digits and a word into an expense', () => {
    expect(padEntry('120', false, ' chai ', 'chip')).toEqual({ ok: true, entry: { type: 'expense', amountPaise: 12000, description: 'chai', source: 'chip' } });
  });
  it('makes income when asked', () => {
    expect(padEntry('1500.5', true, '', 'quick')).toMatchObject({ ok: true, entry: { type: 'income', amountPaise: 150050 } });
  });
  it('reads a trailing point and a leading one', () => {
    expect(padPaise('12.')).toBe(1200);
    expect(padPaise('0.5')).toBe(50);
  });
  it('asks for an amount when there is none or it is zero', () => {
    for (const d of ['', '0', '0.', '0.00']) expect(padEntry(d, false, 'x', 'quick')).toEqual({ ok: false, message: 'Type an amount first' });
  });
  it('is never wrong about any amount the pad can make', () => {
    const all = everyPadString();
    expect(all.length).toBeGreaterThan(1000);
    for (const d of all) {
      const r = padEntry(d, false, '', 'quick');
      if (r.ok) expect(Number.isSafeInteger(r.entry.amountPaise) && r.entry.amountPaise > 0).toBe(true);
      else expect(['Type an amount first', 'That amount is too large']).toContain(r.message);
    }
  });
  it('matches the digits shown, for a plain amount', () => {
    expect(padPaise('999999999.99')).toBe(99999999999);
  });
});

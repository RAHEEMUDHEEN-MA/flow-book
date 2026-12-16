import { describe, expect, it } from 'vitest';
import { dayKey, dayLabel, fromDateInput, isSensibleDate, toDateInput } from './day';

const at = (iso: string) => Date.parse(iso);

describe('days in India time', () => {
  it('starts a new day at 18:30 UTC', () => {
    expect(dayKey(at('2026-12-16T18:29:59Z'))).toBe('2026-12-16');
    expect(dayKey(at('2026-12-16T18:30:00Z'))).toBe('2026-12-17');
  });

  it('labels today and yesterday', () => {
    const now = at('2026-12-16T12:00:00Z');
    expect(dayLabel(at('2026-12-16T01:00:00Z'), now)).toBe('Today');
    expect(dayLabel(at('2026-12-15T12:00:00Z'), now)).toBe('Yesterday');
    expect(dayLabel(at('2026-12-10T12:00:00Z'), now)).toContain('10');
  });
});

describe('date input', () => {
  it('shows India time and reads it back', () => {
    const ms = at('2026-12-16T20:00:00Z');
    expect(toDateInput(ms)).toBe('2026-12-17T01:30');
    expect(fromDateInput(toDateInput(ms))).toBe(ms);
  });
});

describe('isSensibleDate', () => {
  const now = at('2026-12-16T12:00:00Z');
  it('refuses a half-typed year and far-off dates', () => {
    expect(isSensibleDate(fromDateInput('0026-12-16T10:00'), now)).toBe(false);
    expect(isSensibleDate(fromDateInput('2062-12-16T10:00'), now)).toBe(false);
    expect(isSensibleDate(NaN, now)).toBe(false);
    expect(isSensibleDate(fromDateInput('2026-01-01T10:00'), now)).toBe(true);
  });
});

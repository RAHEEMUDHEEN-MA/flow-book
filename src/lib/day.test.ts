import { describe, expect, it } from 'vitest';
import { dayKey, dayLabel } from './day';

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

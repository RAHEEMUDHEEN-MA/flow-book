import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rollAt, toMs } from './motion';

describe('rollAt', () => {
  it('starts at the old amount and ends exactly on the new one', () => {
    expect(rollAt(19200, 31250, 0)).toBe(19200);
    expect(rollAt(19200, 31250, 1)).toBe(31250);
  });
  it('shows whole rupees on the way, in either direction', () => {
    for (const t of [0.1, 0.5, 0.9]) {
      expect(rollAt(19200, 31250, t) % 100).toBe(0);
      expect(rollAt(31200, 19200, t)).toBeLessThan(31200);
    }
  });
});

describe('toMs', () => {
  it('reads either unit', () => {
    expect(toMs('220ms', 0)).toBe(220);
    expect(toMs('.22s', 0)).toBe(220);
    expect(toMs('', 200)).toBe(200);
  });
});

it('keeps every duration token between 150 and 250 ms', () => {
  const css = readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8');
  const durations = [...css.matchAll(/--dur-[\w-]+:\s*([\d.]+m?s)/g)].map((m) => toMs(m[1], 0));
  expect(durations.length).toBeGreaterThan(0);
  for (const ms of durations) {
    expect(ms).toBeGreaterThanOrEqual(150);
    expect(ms).toBeLessThanOrEqual(250);
  }
});

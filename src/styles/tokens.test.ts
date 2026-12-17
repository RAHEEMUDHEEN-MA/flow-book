import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

/** The colour tokens of the block that opens with `selector {`. */
const colours = (selector: string): Record<string, string> => {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/g)].map((m) => [m[1], m[2]]));
};

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [foreground, background, least ratio]: 4.5 for text, 3 for the edge of a control (WCAG AA).
const PAIRS: Array<[string, string, number]> = [
  ['ink', 'bg', 4.5],
  ['ink', 'surface', 4.5],
  ['ink-2', 'bg', 4.5],
  ['ink-2', 'surface', 4.5],
  ['accent', 'bg', 4.5],
  ['accent', 'surface', 4.5],
  ['on-accent', 'accent', 4.5],
  ['income', 'bg', 4.5],
  ['income', 'surface', 4.5],
  ['danger', 'bg', 4.5],
  ['danger', 'surface', 4.5],
  ['danger', 'danger-soft', 4.5],
  ['edge', 'bg', 3],
  ['edge', 'surface', 3],
];

const dark = colours(":root[data-theme='dark']");

describe.each([
  ['light', colours(':root')],
  ['dark', dark],
])('%s colours', (_, theme) => {
  it.each(PAIRS)('%s on %s is readable', (fg, bg, least) => {
    expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(least);
  });
});

it('gives the phone’s dark setting and the chosen dark theme the same colours', () => {
  expect(colours(":root:not([data-theme='light'])")).toEqual(dark);
});

describe.each([
  ['light', colours(':root')],
  ['dark', dark],
])('%s layers', (_, theme) => {
  it('raises surfaces above the page, so the page stays the quietest layer', () => {
    expect(luminance(theme.surface)).toBeGreaterThan(luminance(theme.bg));
  });
  it('keeps the hairline visible against both', () => {
    expect(contrast(theme.line, theme.bg)).toBeGreaterThan(1.05);
    expect(contrast(theme.line, theme.surface)).toBeGreaterThan(1.05);
  });
});

it('is true black in dark mode and never pure white in light', () => {
  expect(dark.bg).toBe('#000000');
  expect(colours(':root').bg).not.toBe('#ffffff');
});

// What moves, and why. Anything not listed here does not move.
//   press        key, chip, button shrinks and tints     confirms the tap
//   new row      settles in; the others slide down       shows what changed
//   undo/delete  the others close the gap                shows what changed
//   total        counts to its new value                 shows what changed
//   tick         "Today's logged" appears                confirms the save
//   sheet, undo bar  rise from the bottom                guides the eye
// Durations and the curve are tokens. Nothing blocks a tap, and reduced motion turns all of it off.

export const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** "220ms" or ".22s" (a minifier may rewrite one as the other) in milliseconds. */
export const toMs = (value: string, fallback: number): number => {
  const n = parseFloat(value);
  if (Number.isNaN(n)) return fallback;
  return value.trim().endsWith('ms') ? n : n * 1000;
};

export const token = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** The amount shown `t` (0 to 1) of the way through a roll: whole rupees while moving, exact at the end. */
export const rollAt = (from: number, to: number, t: number): number =>
  t >= 1 ? to : Math.round((from + (to - from) * (1 - (1 - t) ** 3)) / 100) * 100;

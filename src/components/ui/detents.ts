// The resting heights of a pull-up panel, and where a drag should come to rest. Pure, so it can be tested without a
// phone: dragging a panel is hard to check from a desk, and a wrong rule here would only show up in someone's hand.

export type Detent = 'peek' | 'half' | 'full';

/** Top to bottom: how far open each height is. */
const ORDER: Detent[] = ['full', 'half', 'peek'];

/** Half rests this far down the panel, as a share of its height. Keep in step with `.ui-panel[data-detent='half']` (ui.css). */
export const HALF = 0.46;

/** A drag faster than this (pixels per millisecond) is a flick: it goes one height further in its direction. */
export const FLICK = 0.5;

/** Moved less than this (pixels) is a tap, not a drag. */
export const SLOP = 6;

/** How far down (pixels) the panel rests at each height. `peek` is how much of it still shows. */
export const offsetsFor = (height: number, peek: number): Record<Detent, number> => ({
  full: 0,
  half: Math.round(height * HALF),
  peek: Math.max(0, height - peek),
});

/** Where a drag lands. `at`: pixels down when the finger lifted. `velocity`: pixels per millisecond, down is positive. */
export const settle = (offsets: Record<Detent, number>, from: Detent, at: number, velocity: number): Detent => {
  if (Math.abs(velocity) > FLICK) {
    const step = velocity > 0 ? 1 : -1;
    return ORDER[Math.min(ORDER.length - 1, Math.max(0, ORDER.indexOf(from) + step))];
  }
  return ORDER.reduce((best, d) => (Math.abs(offsets[d] - at) < Math.abs(offsets[best] - at) ? d : best), ORDER[ORDER.length - 1]);
};

/** A tap on the handle opens it one more height, and from the top goes back to the bottom. */
export const nextOnTap = (d: Detent): Detent => (d === 'peek' ? 'half' : d === 'half' ? 'full' : 'peek');

/** The arrow keys move one height at a time and stop at the ends. */
export const step = (d: Detent, direction: 'up' | 'down'): Detent => {
  const i = ORDER.indexOf(d) + (direction === 'down' ? 1 : -1);
  return ORDER[Math.min(ORDER.length - 1, Math.max(0, i))];
};

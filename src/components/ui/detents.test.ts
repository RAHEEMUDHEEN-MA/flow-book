import { describe, expect, it } from 'vitest';
import { FLICK, HALF, nextOnTap, offsetsFor, settle, step } from './detents';

const offsets = offsetsFor(600, 140); // full 0, half 276, peek 460

describe('offsetsFor', () => {
  it('rests at the top, part way, and with only the peek showing', () => {
    expect(offsets).toEqual({ full: 0, half: Math.round(600 * HALF), peek: 460 });
  });
  it('never goes above the top for a panel shorter than its peek', () => {
    expect(offsetsFor(100, 140).peek).toBe(0);
  });
});

describe('settle', () => {
  it('goes to the nearest height after a slow drag', () => {
    expect(settle(offsets, 'peek', 400, 0.1)).toBe('peek');
    expect(settle(offsets, 'peek', 300, 0.1)).toBe('half');
    expect(settle(offsets, 'peek', 120, 0.1)).toBe('full');
    expect(settle(offsets, 'full', 200, -0.1)).toBe('half');
  });

  it('a flick up goes one height further, however short', () => {
    expect(settle(offsets, 'peek', 440, -(FLICK + 0.1))).toBe('half');
    expect(settle(offsets, 'half', 270, -(FLICK + 0.1))).toBe('full');
  });

  it('a flick down closes one height, and stops at the ends', () => {
    expect(settle(offsets, 'full', 10, FLICK + 0.1)).toBe('half');
    expect(settle(offsets, 'peek', 460, FLICK + 0.1)).toBe('peek');
    expect(settle(offsets, 'full', 0, -(FLICK + 0.1))).toBe('full');
  });

  it('a drag that goes back where it started stays', () => {
    expect(settle(offsets, 'half', 280, 0)).toBe('half');
  });
});

describe('taps and keys', () => {
  it('a tap opens one more height, then closes from the top', () => {
    expect(nextOnTap('peek')).toBe('half');
    expect(nextOnTap('half')).toBe('full');
    expect(nextOnTap('full')).toBe('peek');
  });
  it('the arrow keys move one height and stop', () => {
    expect(step('peek', 'up')).toBe('half');
    expect(step('full', 'up')).toBe('full');
    expect(step('peek', 'down')).toBe('peek');
    expect(step('full', 'down')).toBe('half');
  });
});

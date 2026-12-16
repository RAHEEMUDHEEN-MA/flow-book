import { useEffect, useRef, useState } from 'react';
import { reducedMotion, rollAt, toMs, token } from './motion';

/**
 * Counts to the new amount. A change mid-roll carries on from what is on screen. The first amount read is shown
 * at once, never counted up from zero. null means not read yet.
 */
export const useRoll = (value: number | null): number | null => {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const start = current.current;
    const show = (v: number | null) => {
      current.current = v;
      setShown(v);
    };
    if (value === null || start === null || start === value || reducedMotion()) {
      show(value);
      return undefined;
    }
    const length = toMs(token('--dur-roll'), 220);
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - began) / length));
      show(rollAt(start, value, t));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
};

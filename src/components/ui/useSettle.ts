import { useLayoutEffect, useRef, type RefObject } from 'react';
import { reducedMotion, toMs, token } from './motion';

/**
 * When rows are added or removed, the rows that stay slide to their new places. `rows` names what is in the list;
 * each child needs a data-key. A change mid-slide carries on from where the row is on screen.
 */
export const useSettle = (list: RefObject<HTMLElement>, rows: string): void => {
  const tops = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const next = new Map<string, number>();
    const still = reducedMotion();
    for (const row of Array.from(list.current?.children ?? []) as HTMLElement[]) {
      const key = row.dataset.key;
      if (!key) continue;
      const top = row.offsetTop;
      next.set(key, top);
      const was = tops.current.get(key);
      if (still || was === undefined || was === top) continue;
      const running = row.getAnimations().filter((a) => a.id === 'settle');
      const offset = running.length ? new DOMMatrix(getComputedStyle(row).transform).m42 : 0;
      running.forEach((a) => a.cancel());
      row.animate([{ transform: `translateY(${was - top + offset}px)` }, { transform: 'none' }], {
        id: 'settle',
        duration: toMs(token('--dur-enter'), 200),
        easing: token('--ease-out') || 'ease-out',
      });
    }
    tops.current = next;
  }, [list, rows]);
};

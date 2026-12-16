import { useLayoutEffect } from 'react';

/**
 * iPhone lays the keyboard over the page without resizing it, so the covered height is measured and given to CSS
 * as --keyboard. Android resizes the page itself (see the viewport meta), and this stays 0.
 */
export const useKeyboard = (): void => {
  useLayoutEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    const root = document.documentElement.style;
    const update = () => root.setProperty('--keyboard', `${Math.round(Math.max(0, window.innerHeight - view.height - view.offsetTop))}px`);
    view.addEventListener('resize', update);
    view.addEventListener('scroll', update);
    update();
    return () => {
      view.removeEventListener('resize', update);
      view.removeEventListener('scroll', update);
      root.removeProperty('--keyboard');
    };
  }, []);
};

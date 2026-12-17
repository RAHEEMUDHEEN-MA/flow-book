import { useLayoutEffect, useState } from 'react';

/**
 * Called once, by the app shell. iPhone lays the keyboard over the page without resizing it, so the covered height
 * is measured and given to CSS as --keyboard (Android resizes the page itself, and this stays 0). Returns whether
 * a keyboard is up, so the tab bar can step aside.
 */
export const useKeyboard = (): boolean => {
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    const root = document.documentElement.style;
    let tallest = 0;
    let width = 0;
    const update = () => {
      // The tallest the page has been at this width; much shorter than that means a keyboard is up.
      if (window.innerWidth !== width) [width, tallest] = [window.innerWidth, 0];
      const height = view.height * view.scale;
      tallest = Math.max(tallest, height);
      setOpen(tallest - height > 150);
      root.setProperty('--keyboard', `${Math.round(Math.max(0, window.innerHeight - view.height - view.offsetTop))}px`);
    };
    view.addEventListener('resize', update);
    view.addEventListener('scroll', update);
    update();
    return () => {
      view.removeEventListener('resize', update);
      view.removeEventListener('scroll', update);
      root.removeProperty('--keyboard');
    };
  }, []);
  return open;
};

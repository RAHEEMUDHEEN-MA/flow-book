// Light or dark: the phone's setting by default ("system"), or the choice made under More.
// index.html applies it before the first paint, so a dark choice never flashes white.

import { useState } from 'react';

export type ThemePref = 'system' | 'light' | 'dark';

const KEY = 'flowbook.theme';

const load = (): ThemePref => {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
};

export const useThemePref = (): [ThemePref, (p: ThemePref) => void] => {
  const [pref, setPref] = useState<ThemePref>(load);
  const set = (p: ThemePref) => {
    if (p === 'system') {
      localStorage.removeItem(KEY);
      document.documentElement.removeAttribute('data-theme');
    } else {
      localStorage.setItem(KEY, p);
      document.documentElement.setAttribute('data-theme', p);
    }
    setPref(p);
  };
  return [pref, set];
};

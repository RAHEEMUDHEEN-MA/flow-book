import { useCallback, useState } from 'react';
import { loadPrefs, savePrefs, type ChipPrefs } from '../lib/chipPrefs';

/** The person's choices about the word chips, saved on this phone each time they change. */
export const useChipPrefs = (): [ChipPrefs, (change: (p: ChipPrefs) => ChipPrefs) => void] => {
  const [prefs, setPrefs] = useState(loadPrefs);
  const update = useCallback((change: (p: ChipPrefs) => ChipPrefs) => {
    setPrefs((p) => {
      const next = change(p);
      if (next !== p) savePrefs(next);
      return next;
    });
  }, []);
  return [prefs, update];
};

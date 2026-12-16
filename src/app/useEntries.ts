import { useEffect, useState } from 'react';
import { store, type Entry } from '../lib/store/store';

/** The entries on this phone, newest first. null until the first read, which takes a few milliseconds. */
export const useEntries = (): { entries: Entry[] | null; failed: boolean } => {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () =>
      store.listEntries().then(
        (list) => live && setEntries(list),
        (e) => {
          console.error('Could not read entries', e);
          if (live) setFailed(true);
        },
      );
    void load();
    const stop = store.subscribe(() => void load());
    return () => {
      live = false;
      stop();
    };
  }, []);
  return { entries, failed };
};

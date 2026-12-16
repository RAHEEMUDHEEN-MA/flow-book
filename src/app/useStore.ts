import { useEffect, useState } from 'react';
import { store, type Book, type Entry } from '../lib/store/store';

export interface Data {
  entries: Entry[];
  books: Book[];
}

/** What is on this phone, reloaded after every change. null until the first read, which takes a few milliseconds. */
export const useData = (): { data: Data | null; failed: boolean } => {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () =>
      Promise.all([store.listEntries(), store.listBooks()]).then(
        ([entries, books]) => live && setData({ entries, books }),
        (e) => {
          console.error('Could not read from this phone', e);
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
  return { data, failed };
};

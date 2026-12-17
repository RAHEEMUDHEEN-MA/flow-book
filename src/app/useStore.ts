import { useEffect, useState } from 'react';
import { store, type Book, type Entry } from '../lib/store/store';

export interface Data {
  entries: Entry[];
  books: Book[];
  /** The book new entries go into, or null before one exists. */
  defaultBookId: string | null;
}

/** What is on this phone, reloaded after every change. null until the first read, which takes a few milliseconds. */
export const useData = (): { data: Data | null; failed: boolean } => {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () =>
      Promise.all([store.listEntries(), store.listBooks(), store.getMeta('defaultBookId')]).then(
        ([entries, books, defaultBookId]) => live && setData({ entries, books, defaultBookId: defaultBookId ?? null }),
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

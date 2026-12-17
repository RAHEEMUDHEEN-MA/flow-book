import { useEffect, useState } from 'react';
import { store } from '../lib/store/store';

type Deleted = Awaited<ReturnType<typeof store.listDeleted>>;

/** What was deleted in the last 30 days, reloaded after every change. null until the first read. */
export const useDeleted = (): Deleted | null => {
  const [deleted, setDeleted] = useState<Deleted | null>(null);
  useEffect(() => {
    let live = true;
    const load = () =>
      store.listDeleted().then(
        (d) => live && setDeleted(d),
        (e) => console.error('Could not read deleted items', e),
      );
    void load();
    const stop = store.subscribe(() => void load());
    return () => {
      live = false;
      stop();
    };
  }, []);
  return deleted;
};

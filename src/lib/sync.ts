// Sends what changed on this phone and takes what changed elsewhere, in batches, until nothing is left to send.

import type { Send } from './api';
import type { Changes, Store } from './store/store';

const BATCH = 500;

export const syncOnce = async (store: Store, send: Send): Promise<void> => {
  for (;;) {
    const since = Number((await store.getMeta('seq')) ?? 0);
    const { rows, changes } = await store.outgoing(BATCH);
    const reply = await send<Changes & { seq: number }>('POST', '/sync', { since, changes });
    await store.sent(rows);
    await store.receive(reply);
    await store.setMeta('seq', String(reply.seq));
    if (rows.length < BATCH) return;
  }
};

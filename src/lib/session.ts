// Signing in and out, apart from the screen, so it can be tested against the real server code.

import type { Send } from './api';
import type { Store } from './store/store';
import { syncOnce } from './sync';

export interface Account {
  id: number;
  email: string;
  name: string;
}

interface LoginReply {
  user: Account;
  defaultBookId: string;
}

/**
 * Entries made before sign-in go to the account. If this phone holds another account's data (its session ran out and
 * someone else signed in), `replace` is asked before it is cleared; returning false leaves everything as it was.
 */
export const signIn = async (store: Store, send: Send, credential: string, replace: () => boolean): Promise<Account | null> => {
  const owner = await store.getMeta('owner');
  const { user, defaultBookId } = await send<LoginReply>('POST', '/auth/google', { credential, defaultBookId: await store.defaultBookId() });
  if (owner && owner !== String(user.id)) {
    if (!replace()) {
      await send('POST', '/auth/logout', {});
      return null;
    }
    await store.clear();
    await store.setDefaultBook(defaultBookId);
  } else if (!owner) {
    await store.adoptDefaultBook(defaultBookId);
  }
  await store.setMeta('owner', String(user.id));
  await syncOnce(store, send);
  return user;
};

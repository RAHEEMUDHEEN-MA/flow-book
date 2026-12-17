// Entering an account (Google, a new guest, or a recovery code), apart from the screen, so it can be tested against
// the real server code.

import type { Send } from './api';
import type { Store } from './store/store';
import { syncOnce } from './sync';

export interface Account {
  id: number;
  /** Empty for a guest. */
  email: string;
  name: string;
  guest?: boolean;
}

interface LoginReply {
  user: Account;
  defaultBookId: string;
}

export type Entry =
  | { path: '/auth/google'; credential: string }
  | { path: '/auth/guest'; name: string }
  | { path: '/auth/recover'; code: string };

/**
 * Whatever way in, entries made on the phone before it go to the account. If the phone holds another account's data
 * (its session ran out and someone else came in), `replace` is asked before it is cleared; returning false leaves
 * everything as it was.
 */
export const enter = async (store: Store, send: Send, how: Entry, replace: () => boolean): Promise<Account | null> => {
  const owner = await store.getMeta('owner');
  const { path, ...rest } = how;
  const { user, defaultBookId } = await send<LoginReply>('POST', path, { ...rest, defaultBookId: await store.defaultBookId() });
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

export const signIn = (store: Store, send: Send, credential: string, replace: () => boolean) =>
  enter(store, send, { path: '/auth/google', credential }, replace);

/** A guest's account is made on the server; their entries so far go up with it. */
export const startGuest = (store: Store, send: Send, name: string, replace: () => boolean) =>
  enter(store, send, { path: '/auth/guest', name }, replace);

export const recover = (store: Store, send: Send, code: string, replace: () => boolean) =>
  enter(store, send, { path: '/auth/recover', code }, replace);

/** A guest adds Google. Same account and entries; the server says 409 if that Google account is already in use. */
export const linkGoogle = (send: Send, credential: string): Promise<LoginReply> => send<LoginReply>('POST', '/auth/link-google', { credential });

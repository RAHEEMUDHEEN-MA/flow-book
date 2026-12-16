// Who is signed in on this phone, and when to sync. Nothing here ever blocks the screen.

import { useSyncExternalStore } from 'react';
import { ApiError, send, Unreachable } from '../lib/api';
import { signIn as signInWith, type Account } from '../lib/session';
import { store } from '../lib/store/store';
import { syncOnce } from '../lib/sync';

export const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';

export interface AccountState {
  account: Account | null;
  /** The session ran out: the data stays, and signing in again carries on. */
  expired: boolean;
  /** waiting: no server to reach. refused: the server would not take a change. */
  status: 'idle' | 'syncing' | 'waiting' | 'refused';
  syncedAt: number | null;
}

const KEY = 'flowbook.account';

const load = (): AccountState => {
  let account: Account | null = null;
  try {
    account = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Account | null;
  } catch {
    // A damaged value: signed out
  }
  return { account, expired: false, status: 'idle', syncedAt: null };
};

let state = load();
const listeners = new Set<() => void>();

const set = (next: Partial<AccountState>) => {
  state = { ...state, ...next };
  if ('account' in next) {
    if (next.account) localStorage.setItem(KEY, JSON.stringify(next.account));
    else localStorage.removeItem(KEY);
  }
  listeners.forEach((fn) => fn());
};

export const useAccount = (): AccountState =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );

let running: Promise<void> | null = null;
let again = false;

const run = async () => {
  do {
    again = false;
    if (!state.account || state.expired) return;
    set({ status: 'syncing' });
    try {
      await syncOnce(store, send);
      set({ status: 'idle', syncedAt: Date.now() });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) set({ status: 'idle', expired: true });
      else {
        if (!(error instanceof Unreachable)) console.error('Sync failed', error);
        set({ status: error instanceof ApiError && error.status === 400 ? 'refused' : 'waiting' });
      }
      return;
    }
  } while (again);
};

/** One sync at a time; a change during one brings another after it. */
export const syncNow = (): Promise<void> => {
  if (running) {
    again = true;
    return running;
  }
  running = run().finally(() => {
    running = null;
  });
  return running;
};

/** Sync when the app opens, comes back, gets its connection back, or something changes. Call once. */
export const startSync = (): (() => void) => {
  let timer: number | undefined;
  const soon = (local: boolean) => {
    if (!local) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void syncNow(), 1000);
  };
  const wake = () => document.visibilityState === 'visible' && void syncNow();
  const stop = store.subscribe(soon);
  window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', wake);
  void syncNow();
  return () => {
    stop();
    window.clearTimeout(timer);
    window.removeEventListener('online', wake);
    document.removeEventListener('visibilitychange', wake);
  };
};

export const signIn = async (credential: string): Promise<void> => {
  const account = await signInWith(store, send, credential, () =>
    window.confirm('This phone has another account’s entries. Remove them and sign in? Anything not yet backed up is lost.'),
  );
  if (account) set({ account, expired: false, status: 'idle', syncedAt: Date.now() });
};

const forget = async () => {
  await store.clear();
  set({ account: null, expired: false, status: 'idle', syncedAt: null });
};

/** Sends what is waiting, ends the session and clears the phone. */
export const signOut = async (): Promise<void> => {
  await syncNow();
  const waiting = (await store.listOutbox()).length;
  if (waiting && !window.confirm(`${waiting} changes are not backed up yet and will be lost. Sign out anyway?`)) return;
  try {
    await send('POST', '/auth/logout', {});
  } catch (error) {
    console.error('Could not reach the server to sign out', error);
  }
  await forget();
};

export const deleteAccount = async (): Promise<void> => {
  await send('DELETE', '/account', {});
  await forget();
};

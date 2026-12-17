// Who is signed in on this phone, and when to sync. Nothing here ever blocks the screen.

import { useSyncExternalStore } from 'react';
import { ApiError, send, Unreachable } from '../lib/api';
import { linkGoogle as linkWith, recover as recoverWith, signIn as signInWith, startGuest, type Account } from '../lib/session';
import { store } from '../lib/store/store';
import { syncOnce } from '../lib/sync';

export const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';

export interface AccountState {
  account: Account | null;
  /**
   * A guest who pressed Continue but whose account isn't made on the server yet (no connection, or no server). They
   * are let in at once; the account is made when the server can be reached.
   */
  guestName: string | null;
  /** The session ran out: the data stays, and signing in again carries on. */
  expired: boolean;
  /** waiting: no server to reach. refused: the server would not take a change. */
  status: 'idle' | 'syncing' | 'waiting' | 'refused';
  syncedAt: number | null;
}

const KEY = 'flowbook.account';
const GUEST_KEY = 'flowbook.guestName';
/** Set once the person has been shown a recovery code, so the reminder on Home stops. */
export const CODE_SEEN = 'flowbook.recoveryShown';

const load = (): AccountState => {
  let account: Account | null = null;
  try {
    account = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Account | null;
  } catch {
    // A damaged value: signed out
  }
  return { account, guestName: account ? null : localStorage.getItem(GUEST_KEY), expired: false, status: 'idle', syncedAt: null };
};

let state = load();
const listeners = new Set<() => void>();

const set = (next: Partial<AccountState>) => {
  state = { ...state, ...next };
  if ('account' in next) {
    if (next.account) localStorage.setItem(KEY, JSON.stringify(next.account));
    else localStorage.removeItem(KEY);
  }
  if ('guestName' in next) {
    if (next.guestName) localStorage.setItem(GUEST_KEY, next.guestName);
    else localStorage.removeItem(GUEST_KEY);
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
    if (state.expired || (!state.account && !state.guestName)) return;
    set({ status: 'syncing' });
    try {
      if (!state.account) {
        // A guest who was let in before the server could be reached: make the account now.
        const account = await startGuest(store, send, state.guestName as string, confirmReplace);
        if (account) set({ account, guestName: null });
      } else await syncOnce(store, send);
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

const confirmReplace = () => window.confirm('This phone has another account’s entries. Remove them and sign in? Anything not yet backed up is lost.');

const entered = (account: Account | null) => {
  if (account) set({ account, guestName: null, expired: false, status: 'idle', syncedAt: Date.now() });
};

export const signIn = async (credential: string): Promise<void> => entered(await signInWith(store, send, credential, confirmReplace));

/** Continue as a guest. Never waits for the server: the person is in at once, and the account follows. */
export const continueAsGuest = (name: string): void => {
  set({ guestName: name.trim().slice(0, 40) || 'Guest' });
  void syncNow();
};

/** Back in with a recovery code. Throws ApiError 401 for a wrong code and Unreachable with no connection. */
export const recoverWithCode = async (code: string): Promise<void> => entered(await recoverWith(store, send, code, confirmReplace));

/** A guest adds Google: the account keeps its data. Throws ApiError 409 when that Google account is already in use. */
export const addGoogle = async (credential: string): Promise<void> => {
  const { user } = await linkWith(send, credential);
  set({ account: user });
};

/** A new recovery code for the guest, replacing any earlier one. Shown once, then the phone forgets it. */
export const newRecoveryCode = async (): Promise<string> => {
  const { code } = await send<{ code: string }>('POST', '/auth/recovery-code', {});
  localStorage.setItem(CODE_SEEN, '1');
  return code;
};

const forget = async () => {
  await store.clear();
  localStorage.removeItem(CODE_SEEN);
  set({ account: null, guestName: null, expired: false, status: 'idle', syncedAt: null });
};

/**
 * Sends what is waiting, ends the session and clears the phone. With `everywhere`, every other phone signed in to the
 * account is signed out too; that needs the server, so if it can't be reached this throws and nothing changes.
 */
export const signOut = async (everywhere = false): Promise<void> => {
  await syncNow();
  const waiting = (await store.listOutbox()).length;
  if (everywhere && !window.confirm('This signs out every phone signed in to this account, including this one. Continue?')) return;
  if (state.account?.guest && !window.confirm('You are a guest. Signing out removes your entries from this phone, and only your recovery code can bring them back. Sign out anyway?')) return;
  if (waiting && !window.confirm(`${waiting} changes are not backed up yet and will be lost. Sign out anyway?`)) return;
  try {
    await send('POST', everywhere ? '/auth/logout-all' : '/auth/logout', {});
  } catch (error) {
    // Signing out of one phone still works offline; signing out of all of them can't.
    if (everywhere && !(error instanceof ApiError && error.status === 401)) throw error;
    console.error('Could not reach the server to sign out', error);
  }
  await forget();
};

export const deleteAccount = async (): Promise<void> => {
  await send('DELETE', '/account', {});
  await forget();
};

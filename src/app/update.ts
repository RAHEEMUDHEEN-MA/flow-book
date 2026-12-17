// App updates. Flow Book is a PWA with a service worker: a new build is fetched and installed in the background, and
// takes over by itself, but the page already open keeps running the old code until it is reloaded. So "an update is
// ready" means a new service worker has taken over while this page is still the old one, and applying it is a reload.
//
// - More → "Check for updates" asks the server now and says what it found.
// - Every 30 minutes while the app is open, and when it comes back after a few minutes away, it checks quietly.
// - The installed app (home screen icon) is kept in the background for days. If it finds an update right after
//   launch, before anything is touched, it reloads by itself: nothing can be lost.
// - Otherwise it only says so, on Home and with a dot on More. It never reloads in the middle of typing.

import { useEffect, useSyncExternalStore } from 'react';

const CHECK_EVERY_MS = 30 * 60 * 1000;
/** Back on screen after this long: check now instead of waiting. */
const RESUME_CHECK_AFTER_MS = 3 * 60 * 1000;
/** A new worker that has not taken over after this long is given up on until the next check. */
const INSTALL_WAIT_MS = 20_000;
/** Installed app: an update found this soon after launch, before any touch or key, is applied right away. */
const LAUNCH_WINDOW_MS = 15_000;

const releasedFormat = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

/** "17 Dec 2026, 9:14 am" in India time, or "" when the time is not known. */
export const releasedAt = (iso: string): string => {
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? '' : releasedFormat.format(at).replace(/\b([AP]M)\b/, (m) => m.toLowerCase());
};

/** Which build this is: the commit it was made from, and when it was released ("" when not known). */
export const buildInfo = (commit = __BUILD_COMMIT__, time = __BUILD_TIME__): { version: string; released: string } => ({ version: commit, released: releasedAt(time) });

// ---- Whether a new version is ready, shared by everything that asks ------------------------------

let ready = false;
const listeners = new Set<() => void>();
const markReady = () => {
  if (ready) return;
  ready = true;
  listeners.forEach((fn) => fn());
};

/** The slice of a service worker registration that checking needs, so it can be tested without a browser. */
export interface Registration {
  update: () => Promise<unknown>;
  installing: ServiceWorker | null;
  waiting: ServiceWorker | null;
}

export type CheckResult = { ok: true; available: boolean } | { ok: false };

/**
 * Asks the server for a newer service worker. If one is found, waits for it to take over, which is when the new
 * build is really there to be loaded.
 */
export const checkRegistration = async (reg: Registration, isReady: () => boolean, waitMs = INSTALL_WAIT_MS): Promise<CheckResult> => {
  try {
    await reg.update();
  } catch {
    return { ok: false };
  }
  const worker = reg.installing ?? reg.waiting;
  if (worker && worker.state !== 'activated') {
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        worker.removeEventListener('statechange', onChange);
        resolve();
      };
      const onChange = () => (worker.state === 'activated' || worker.state === 'redundant') && done();
      const timer = setTimeout(done, waitMs);
      worker.addEventListener('statechange', onChange);
    });
    // The page hears of the takeover a moment after the worker is active.
    for (let i = 0; i < 10 && !isReady(); i += 1) await new Promise((r) => setTimeout(r, 100));
  }
  return { ok: true, available: isReady() };
};

export const checkNow = async (): Promise<CheckResult> => {
  if (!('serviceWorker' in navigator)) return { ok: true, available: ready };
  const reg = await navigator.serviceWorker.getRegistration();
  // No worker yet (the first visit, or a browser that does not run one): nothing newer can be waiting.
  if (!reg) return { ok: true, available: ready };
  return checkRegistration(reg, () => ready);
};

/** Loads the new build. */
export const applyUpdate = (): void => window.location.reload();

export const useUpdateReady = (): boolean =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => ready,
  );

const installed = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Mount once, in the app shell: listens for a takeover and checks now and then. */
export const useUpdateWatcher = (): void => {
  useEffect(() => {
    if (import.meta.env.DEV || !('serviceWorker' in navigator)) return undefined;
    const startedAt = Date.now();
    let touched = false;
    let hiddenAt = 0;
    // A worker taking over when there was none before is the first visit, not an update.
    let hadWorker = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      if (!hadWorker) {
        hadWorker = true;
        return;
      }
      markReady();
      if (installed() && !touched && Date.now() - startedAt < LAUNCH_WINDOW_MS) applyUpdate();
    };
    const quietCheck = () => {
      if (document.visibilityState !== 'visible') return;
      void navigator.serviceWorker.getRegistration().then((reg) => reg?.update().catch(() => undefined));
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      const away = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      if (away >= RESUME_CHECK_AFTER_MS) quietCheck();
    };
    const onTouch = () => {
      touched = true;
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pointerdown', onTouch, { once: true, capture: true });
    window.addEventListener('keydown', onTouch, { once: true, capture: true });
    // Launch: the browser checks on its own when the page loads, but not always soon; ask now.
    quietCheck();
    const timer = window.setInterval(quietCheck, CHECK_EVERY_MS);
    return () => {
      window.clearInterval(timer);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointerdown', onTouch, { capture: true });
      window.removeEventListener('keydown', onTouch, { capture: true });
    };
  }, []);
};

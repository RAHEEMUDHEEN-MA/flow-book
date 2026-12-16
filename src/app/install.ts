// Adding the app to the home screen. It matters here: entries live on the phone, and Safari can clear a site's data
// after a week unused unless it is installed.

import { useEffect, useState } from 'react';

interface PromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let prompt: PromptEvent | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((fn) => fn());

// The browser offers this once, possibly before any screen is showing, so it is caught here.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  prompt = e as PromptEvent;
  tell();
});
window.addEventListener('appinstalled', () => {
  prompt = null;
  tell();
});

const installed = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export type InstallWay = 'button' | 'apple' | null;

export const useInstall = (): { way: InstallWay; install: () => Promise<void> } => {
  const [, setTick] = useState(0);
  useEffect(() => {
    const fn = () => setTick((n) => n + 1);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  const way: InstallWay = installed() ? null : prompt ? 'button' : isApple() ? 'apple' : null;
  const install = async () => {
    const p = prompt;
    if (!p) return;
    prompt = null;
    await p.prompt();
    await p.userChoice;
    tell();
  };
  return { way, install };
};

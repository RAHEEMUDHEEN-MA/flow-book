// One "Saved / Deleted … Undo" message at a time, for the whole app. A newer one replaces the older.

export interface ToastMessage {
  id: number;
  text: string;
  undo: () => void;
}

let current: ToastMessage | null = null;
let count = 0;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((fn) => fn());

export const showToast = (text: string, undo: () => void) => {
  current = { id: ++count, text, undo };
  tell();
};

export const clearToast = () => {
  current = null;
  tell();
};

export const getToast = () => current;

export const onToast = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

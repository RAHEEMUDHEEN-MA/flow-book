import { useEffect, useSyncExternalStore, type ReactElement } from 'react';
import { clearToast, getToast, onToast } from '../app/toast';

const UNDO_MS = 6000;

export function Toast(): ReactElement | null {
  const toast = useSyncExternalStore(onToast, getToast);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(clearToast, UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);
  if (!toast) return null;
  return (
    <div className="toast" role="status">
      <span className="toast-text">{toast.text}</span>
      <button
        onClick={() => {
          toast.undo();
          clearToast();
        }}
      >
        Undo
      </button>
    </div>
  );
}

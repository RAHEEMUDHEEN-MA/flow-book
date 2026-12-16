import { useState, type ReactElement } from 'react';
import { useInstall } from '../app/install';

const KEY = 'flowbook.installDismissed';

/** `always`: under More, where it can't be dismissed away. */
export function InstallCard({ always = false }: { always?: boolean }): ReactElement | null {
  const { way, install } = useInstall();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(KEY) === '1');
  if (!way || (dismissed && !always)) return null;
  return (
    <div className="card">
      <div className="card-title">Add Flow Book to your home screen</div>
      <p className="small muted">
        {way === 'apple'
          ? 'In Safari, tap Share, then “Add to Home Screen”. This stops the phone clearing your entries.'
          : 'It opens like an app and keeps your entries safer.'}
      </p>
      <div className="actions">
        {way === 'button' && (
          <button className="btn primary" onClick={() => void install()}>
            Install
          </button>
        )}
        {!always && (
          <button
            className="btn ghost"
            onClick={() => {
              localStorage.setItem(KEY, '1');
              setDismissed(true);
            }}
          >
            Not now
          </button>
        )}
      </div>
    </div>
  );
}

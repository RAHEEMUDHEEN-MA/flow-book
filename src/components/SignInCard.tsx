// "Sign in with Google to back up". Shown only when a client ID is configured, and never in the way.

import { useEffect, useRef, useState, type ReactElement } from 'react';
import { addGoogle, CLIENT_ID, signIn, useAccount } from '../app/account';
import { ApiError } from '../lib/api';

interface Google {
  accounts: {
    id: {
      initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void;
      renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
    };
  };
}

const KEY = 'flowbook.signInDismissed';

let loading: Promise<Google> | null = null;
/** Google's script, fetched only when the button is about to show. */
const loadGoogle = () =>
  (loading ??= new Promise<Google>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => resolve((window as unknown as { google: Google }).google);
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('Could not load Google sign-in'));
    };
    document.head.appendChild(script);
  }));

/** Google is set up once; whichever button is on screen says what happens with the answer. */
let initialized = false;
let onCredential: (credential: string) => void = () => undefined;

const initialize = (google: Google) => {
  if (initialized) return;
  initialized = true;
  google.accounts.id.initialize({ client_id: CLIENT_ID, callback: ({ credential }) => onCredential(credential) });
};

/** Google's own button. Nothing shows without a client ID. `onCredential` gets Google's answer. */
export function GoogleButton({ onCredential: handle, onError }: { onCredential: (credential: string) => void; onError: (message: string) => void }): ReactElement | null {
  const button = useRef<HTMLDivElement>(null);
  const latest = useRef(handle);
  latest.current = handle;
  useEffect(() => {
    if (!CLIENT_ID) return;
    loadGoogle().then(
      (google) => {
        if (!button.current) return;
        onCredential = (credential) => latest.current(credential);
        initialize(google);
        google.accounts.id.renderButton(button.current, { theme: 'outline', size: 'large', text: 'continue_with', width: 260 });
      },
      () => onError('Google needs a connection.'),
    );
  }, [onError]);
  return CLIENT_ID ? <div className="google-button" ref={button} /> : null;
}

/** "Back up with Google": for someone with no account, an expired one, or a guest who can add Google. */
export function SignInCard({ always = false }: { always?: boolean }): ReactElement | null {
  const { account, expired } = useAccount();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(KEY) === '1');
  const [error, setError] = useState('');
  const guest = Boolean(account?.guest);
  const shown = Boolean(CLIENT_ID) && (!account || expired || guest) && (always || expired || !dismissed);

  const answer = (credential: string) => {
    setError('');
    (guest && !expired ? addGoogle : signIn)(credential).catch((e) => {
      console.error('Google sign-in failed', e);
      setError(e instanceof ApiError && e.status === 409 ? 'That Google account already has its own entries, so it can’t be added here.' : 'Could not sign in. Please try again.');
    });
  };

  if (!shown) return null;
  return (
    <div className="card">
      <div className="card-title">{expired ? 'Sign in again to keep backing up' : guest ? 'Add Google' : 'Back up your entries'}</div>
      <p className="small muted">
        {guest ? 'Keep these entries and sign in with Google from now on, on any phone.' : 'Sign in with Google to keep them safe and see them on another phone.'}
      </p>
      <GoogleButton onCredential={answer} onError={setError} />
      {error && <p className="quick-note bad">{error}</p>}
      <p className="tiny faint">
        <a href="/privacy.html">Privacy</a>
      </p>
      {!always && !expired && !guest && (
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
  );
}

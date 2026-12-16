// "Sign in with Google to back up". Shown only when a client ID is configured, and never in the way.

import { useEffect, useRef, useState, type ReactElement } from 'react';
import { CLIENT_ID, signIn, useAccount } from '../app/account';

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

/** Google is set up once; the card on screen says where an error goes. */
let initialized = false;
let report: (message: string) => void = () => undefined;

const initialize = (google: Google) => {
  if (initialized) return;
  initialized = true;
  google.accounts.id.initialize({
    client_id: CLIENT_ID,
    callback: ({ credential }) => {
      report('');
      signIn(credential).catch((e) => {
        console.error('Sign-in failed', e);
        report('Could not sign in. Please try again.');
      });
    },
  });
};

export function SignInCard({ always = false }: { always?: boolean }): ReactElement | null {
  const { account, expired } = useAccount();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(KEY) === '1');
  const [error, setError] = useState('');
  const button = useRef<HTMLDivElement>(null);
  const shown = Boolean(CLIENT_ID) && (!account || expired) && (always || expired || !dismissed);

  useEffect(() => {
    if (!shown) return;
    loadGoogle().then(
      (google) => {
        if (!button.current) return;
        report = setError;
        initialize(google);
        google.accounts.id.renderButton(button.current, { theme: 'outline', size: 'large', text: 'signin_with', width: 260 });
      },
      () => setError('Sign-in needs a connection.'),
    );
  }, [shown]);

  if (!shown) return null;
  return (
    <div className="card">
      <div className="card-title">{expired ? 'Sign in again to keep backing up' : 'Back up your entries'}</div>
      <p className="small muted">Sign in with Google to keep them safe and see them on another phone.</p>
      <div className="google-button" ref={button} />
      {error && <p className="quick-note bad">{error}</p>}
      <p className="tiny faint">
        <a href="/privacy.html">Privacy</a>
      </p>
      {!always && !expired && (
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

// The first screen: one tap to a guest account with a made-up name, Google, or a recovery code. The tap never waits
// for the server; the account is made as soon as it can be.

import { useCallback, useState, type ReactElement } from 'react';
import { Icon } from '../app/icons';
import { continueAsGuest, signIn } from '../app/account';
import { GoogleButton } from '../components/SignInCard';
import { RecoveryEntry } from '../components/RecoveryEntry';
import { Button } from '../components/ui/Button';
import { suggestName } from '../lib/guestName';
import './welcome.css';

export function Welcome(): ReactElement {
  const [name, setName] = useState(() => suggestName());
  const [code, setCode] = useState(false);
  const [error, setError] = useState('');
  const answer = useCallback((credential: string) => {
    setError('');
    signIn(credential).catch((e) => {
      console.error('Google sign-in failed', e);
      setError('Could not sign in. Please try again.');
    });
  }, []);

  return (
    <main className="welcome">
      <div className="welcome-body">
        <img className="welcome-logo" src="/pwa-192x192.png" alt="" />
        <h1>Flow Book</h1>
        <p className="welcome-lead">Log what you spend in a few seconds.</p>

        {code ? (
          <>
            <RecoveryEntry />
            <Button kind="link" onClick={() => setCode(false)}>
              Back
            </Button>
          </>
        ) : (
          <>
            <form
              className="welcome-form"
              onSubmit={(event) => {
                event.preventDefault();
                continueAsGuest(name);
              }}
            >
              <label className="welcome-label" htmlFor="guest-name">
                Your name here
              </label>
              <div className="welcome-name">
                <input id="guest-name" className="ui-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="off" autoCapitalize="none" spellCheck={false} />
                <Button aria-label="Another name" onClick={() => setName(suggestName())}>
                  <Icon name="refresh" size={20} />
                </Button>
              </div>
              <Button kind="primary" type="submit" block>
                Continue
              </Button>
            </form>
            <GoogleButton onCredential={answer} onError={setError} />
            {error && (
              <p className="welcome-error" role="alert">
                {error}
              </p>
            )}
            <Button kind="link" onClick={() => setCode(true)}>
              I have a recovery code
            </Button>
          </>
        )}
      </div>
      <p className="welcome-fine">
        <a href="/privacy.html">Privacy</a>
      </p>
    </main>
  );
}

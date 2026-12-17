import { useState, type ReactElement } from 'react';
import { Icon } from '../app/icons';
import { applyUpdate, buildInfo, checkNow, useUpdateReady } from '../app/update';
import { deleteAccount, newRecoveryCode, signOut, syncNow, useAccount } from '../app/account';
import { ApiError, Unreachable } from '../lib/api';
import { RecoveryEntry } from '../components/RecoveryEntry';
import { useThemePref, type ThemePref } from '../app/themePref';
import { InstallCard } from '../components/InstallCard';
import { SignInCard } from '../components/SignInCard';
import { timeLabel } from '../lib/day';

const THEMES: Array<{ value: ThemePref; label: string }> = [
  { value: 'system', label: 'Phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** A guest's way back in. A code is shown once and the server keeps only its hash, so asking again makes a new one. */
function RecoveryCard(): ReactElement {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const show = async () => {
    setBusy(true);
    setError('');
    try {
      setCode(await newRecoveryCode());
    } catch (e) {
      setError(e instanceof Unreachable || (e instanceof ApiError && e.status !== 401) ? 'Needs a connection. Try again when you are online.' : 'Sign in again first.');
    }
    setBusy(false);
  };
  return (
    <div className="card">
      <div className="card-title">Recovery code</div>
      {code ? (
        <>
          <p className="recovery-code">{code}</p>
          <p className="small muted">Write it down or save it somewhere safe. It is the only way to get these entries back on a new phone. It won’t be shown again, and any earlier code stops working.</p>
          <button className="btn ghost" onClick={() => void navigator.clipboard?.writeText(code)}>
            Copy
          </button>
        </>
      ) : (
        <>
          <p className="small muted">You are using a guest account. Save a recovery code so you can get your entries back if you lose this phone.</p>
          <button className="btn primary" onClick={() => void show()} disabled={busy}>
            Show a new code
          </button>
        </>
      )}
      {error && <p className="quick-note bad">{error}</p>}
    </div>
  );
}

function AccountCard(): ReactElement | null {
  const { account, status, syncedAt, expired } = useAccount();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  if (!account) return null;
  return (
    <>
    <div className="card">
      <div className="card-title">{account.name}</div>
      <p className="small muted">{account.guest ? 'Guest account' : account.email}</p>
      <p className="small muted">
        {expired
          ? 'Signed out on the server. Sign in again to back up.'
          : status === 'refused'
            ? 'Some changes can’t be backed up. They are still on this phone.'
            : status === 'syncing'
            ? 'Backing up…'
            : status === 'waiting'
              ? 'Waiting for a connection to back up.'
              : syncedAt
                ? `Backed up at ${timeLabel(syncedAt)}`
                : 'Signed in'}
      </p>
      <div className="actions">
        <button className="btn ghost" onClick={() => void syncNow()} disabled={expired}>
          Back up now
        </button>
        <button className="btn ghost" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
      {!expired && (
        <button
          className="btn danger block"
          style={{ marginTop: 8 }}
          onClick={() => {
            if (!confirming) return setConfirming(true);
            deleteAccount().catch(() => setError('Could not delete just now. Check your connection.'));
          }}
        >
          {confirming ? 'Tap again to delete your account and all entries' : 'Delete account'}
        </button>
      )}
      {error && <p className="quick-note bad">{error}</p>}
    </div>
    {account.guest && expired && (
      <div className="card">
        <div className="card-title">Sign in again</div>
        <RecoveryEntry />
      </div>
    )}
    {account.guest && !expired && <RecoveryCard />}
    </>
  );
}

type Check = 'idle' | 'checking' | 'latest' | 'failed' | 'updating';

/** More → App: which version this is, and a button to look for a newer one. */
function UpdateCard(): ReactElement {
  const build = buildInfo();
  const ready = useUpdateReady();
  const [check, setCheck] = useState<Check>('idle');
  const busy = check === 'checking' || check === 'updating';
  const press = async () => {
    if (ready) {
      setCheck('updating');
      applyUpdate();
      return;
    }
    setCheck('checking');
    const result = await checkNow();
    setCheck(!result.ok ? 'failed' : result.available ? 'idle' : 'latest');
  };
  const sub = ready
    ? 'Tap to update to the new version'
    : check === 'checking'
      ? 'Checking…'
      : check === 'latest'
        ? 'You have the latest version'
        : check === 'failed'
          ? 'Could not check. Check your connection and try again.'
          : '';
  return (
    <div className="card list">
      <button className="list-item" onClick={busy ? undefined : () => void press()} aria-busy={busy}>
        <span className="grow">
          <span className="name">{check === 'updating' ? 'Updating…' : ready ? 'Update available' : 'Check for updates'}</span>
          {sub && (
            <span className="tiny faint" role="status">
              {sub}
            </span>
          )}
          <span className="tiny faint">Version {build.version}</span>
          {build.released && <span className="tiny faint">Released {build.released}</span>}
        </span>
        <Icon name="refresh" size={20} />
      </button>
    </div>
  );
}

export function MoreScreen(): ReactElement {
  const [theme, setTheme] = useThemePref();
  const { account, guestName } = useAccount();
  return (
    <main className="page">
      <h1 className="page-title">More</h1>
      <SignInCard always />
      <AccountCard />
      <div className="card">
        <div className="card-title">Theme</div>
        <div className="segmented">
          {THEMES.map((t) => (
            <button key={t.value} aria-pressed={theme === t.value} onClick={() => setTheme(t.value)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <InstallCard always />
      <UpdateCard />
      {!account && guestName && <p className="small muted">Your entries are saved on this phone. Your account is made as soon as the app can reach the server.</p>}
      <p className="small muted">
        <a href="/privacy.html">Privacy</a>
      </p>
    </main>
  );
}

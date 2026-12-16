import { useState, type ReactElement } from 'react';
import { CLIENT_ID, deleteAccount, signOut, syncNow, useAccount } from '../app/account';
import { useThemePref, type ThemePref } from '../app/themePref';
import { InstallCard } from '../components/InstallCard';
import { SignInCard } from '../components/SignInCard';
import { timeLabel } from '../lib/day';

const THEMES: Array<{ value: ThemePref; label: string }> = [
  { value: 'system', label: 'Phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function AccountCard(): ReactElement | null {
  const { account, status, syncedAt, expired } = useAccount();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  if (!account) return null;
  return (
    <div className="card">
      <div className="card-title">{account.name}</div>
      <p className="small muted">{account.email}</p>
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
  );
}

export function MoreScreen(): ReactElement {
  const [theme, setTheme] = useThemePref();
  const { account } = useAccount();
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
      {!account && <p className="small muted">Your entries are saved on this phone only.{CLIENT_ID ? '' : ' Backup is not available yet.'}</p>}
      <p className="small muted">
        <a href="/privacy.html">Privacy</a>
      </p>
    </main>
  );
}

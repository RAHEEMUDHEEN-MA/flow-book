import { useState, type ReactElement } from 'react';
import { applyUpdate, buildInfo, checkNow, useUpdateReady } from '../app/update';
import { deleteAccount, newRecoveryCode, signOut, syncNow, useAccount } from '../app/account';
import { ApiError, Unreachable } from '../lib/api';
import { RecoveryEntry } from '../components/RecoveryEntry';
import { useThemePref, type ThemePref } from '../app/themePref';
import { InstallCard } from '../components/InstallCard';
import { SignInCard } from '../components/SignInCard';
import { Group, GroupPad, Item } from '../components/ui/Group';
import { PageHeader } from '../components/ui/PageHeader';
import { Segmented } from '../components/ui/Segmented';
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
    <Group title="Recovery code" footer={error ? <span className="ui-error">{error}</span> : undefined}>
      {code ? (
        <>
          <GroupPad>
            <p className="ui-code">{code}</p>
            <p className="ui-note">Write it down or save it somewhere safe. It is the only way to get these entries back on a new phone. It won’t be shown again, and any earlier code stops working.</p>
          </GroupPad>
          <Item label="Copy" tone="accent" onClick={() => void navigator.clipboard?.writeText(code)} />
        </>
      ) : (
        <>
          <GroupPad>
            <p className="ui-note">You are using a guest account. Save a recovery code so you can get your entries back if you lose this phone.</p>
          </GroupPad>
          <Item label="Show a new code" tone="accent" busy={busy} disabled={busy} onClick={() => void show()} />
        </>
      )}
    </Group>
  );
}

function AccountCard(): ReactElement | null {
  const { account, status, syncedAt, expired } = useAccount();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  if (!account) return null;
  const backup = expired
    ? 'Signed out on the server. Sign in again to back up.'
    : status === 'refused'
      ? 'Some changes can’t be backed up. They are still on this phone.'
      : status === 'syncing'
        ? 'Backing up…'
        : status === 'waiting'
          ? 'Waiting for a connection to back up.'
          : syncedAt
            ? `Backed up at ${timeLabel(syncedAt)}`
            : 'Signed in';
  return (
    <>
      <Group title="Account" footer={error ? <span className="ui-error">{error}</span> : undefined}>
        <Item strong label={account.name} detail={account.guest ? 'Guest account' : account.email} />
        <Item label="Back up now" detail={backup} tone="accent" onClick={() => void syncNow()} disabled={expired} />
        <Item label="Sign out" onClick={() => void signOut()} />
        {!expired && (
          <Item
            label="Sign out of all phones"
            onClick={() => signOut(true).catch(() => setError('Could not sign out everywhere just now. Check your connection.'))}
          />
        )}
        {!expired && (
          <Item
            label={confirming ? 'Tap again to delete your account and all entries' : 'Delete account'}
            tone="danger"
            onClick={() => {
              if (!confirming) return setConfirming(true);
              deleteAccount().catch(() => setError('Could not delete just now. Check your connection.'));
            }}
          />
        )}
      </Group>
      {account.guest && expired && (
        <Group title="Sign in again">
          <GroupPad>
            <RecoveryEntry />
          </GroupPad>
        </Group>
      )}
      {account.guest && !expired && <RecoveryCard />}
    </>
  );
}

type Check = 'idle' | 'checking' | 'latest' | 'failed' | 'updating';

/** More → App: which version this is, and a row to look for a newer one. */
function UpdateItems(): ReactElement {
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
    <>
      <Item
        label={check === 'updating' ? 'Updating…' : ready ? 'Update available' : 'Check for updates'}
        detail={sub ? <span role="status">{sub}</span> : undefined}
        tone="accent"
        icon={ready ? undefined : 'refresh'}
        busy={busy}
        onClick={busy ? undefined : () => void press()}
      />
      <Item label="Version" value={build.version} detail={build.released ? `Released ${build.released}` : undefined} />
    </>
  );
}

export function MoreScreen(): ReactElement {
  const [theme, setTheme] = useThemePref();
  const { account, guestName } = useAccount();
  return (
    <main className="page">
      <PageHeader title="More" />
      <InstallCard />
      <SignInCard />
      <AccountCard />
      {!account && guestName && (
        <Group title="Account">
          <Item strong label={guestName} detail="Saved on this phone. Your account is made as soon as the app can reach the server." />
        </Group>
      )}
      <Group title="Appearance">
        <GroupPad>
          <Segmented label="Theme" options={THEMES} value={theme} onChange={setTheme} />
        </GroupPad>
      </Group>
      <Group title="App">
        <UpdateItems />
        <Item label="Recently deleted" href="#/more/deleted" chevron />
        <Item label="Privacy" href="/privacy.html" chevron />
      </Group>
    </main>
  );
}

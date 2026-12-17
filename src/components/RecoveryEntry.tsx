// "I have a recovery code": the way back into a guest account on a new phone, or after being signed out.

import { useState, type FormEvent, type ReactElement } from 'react';
import { recoverWithCode } from '../app/account';
import { ApiError } from '../lib/api';
import { Button } from './ui/Button';
import { Field } from './ui/Field';

export function RecoveryEntry({ onDone }: { onDone?: () => void }): ReactElement {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await recoverWithCode(code);
      onDone?.();
    } catch (e) {
      setError(e instanceof ApiError && e.status === 401 ? 'That code is not right. Check it and try again.' : e instanceof ApiError && e.status === 429 ? 'Too many tries. Wait a minute.' : 'Could not reach the server. Check your connection.');
    }
    setBusy(false);
  };
  return (
    <form className="welcome-form" onSubmit={submit}>
      <Field label="Recovery code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={40} error={error} />
      <Button kind="primary" type="submit" block loading={busy} disabled={!code.trim()}>
        Restore my entries
      </Button>
    </form>
  );
}

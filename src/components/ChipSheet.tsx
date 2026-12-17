// What holding a word chip offers: keep it first, change what one tap saves, or remove it.

import { useState, type FormEvent, type ReactElement } from 'react';
import { paiseToInput } from '../lib/money';
import { padPaise } from '../lib/padEntry';
import { Button } from './ui/Button';
import { Field } from './ui/Field';
import { Sheet } from './ui/Sheet';

export function ChipSheet({
  word,
  amountPaise,
  pinned,
  amountSet,
  onPin,
  onAmount,
  onClearAmount,
  onRemove,
  onClose,
}: {
  word: string;
  amountPaise: number | null;
  pinned: boolean;
  /** The amount was chosen by the person, not worked out from their entries. */
  amountSet: boolean;
  onPin: () => void;
  onAmount: (paise: number) => void;
  onClearAmount: () => void;
  onRemove: () => void;
  onClose: () => void;
}): ReactElement {
  const [amount, setAmount] = useState(amountPaise ? paiseToInput(amountPaise) : '');
  const [error, setError] = useState('');

  const saveAmount = (event: FormEvent) => {
    event.preventDefault();
    const paise = padPaise(amount);
    if (!paise) {
      setError('Enter an amount, like 15 or 99.50');
      return;
    }
    onAmount(paise);
  };

  return (
    <Sheet title={word} onClose={onClose}>
      <Button block onClick={onPin}>
        {pinned ? 'Unpin from the front' : 'Pin to the front'}
      </Button>
      <form onSubmit={saveAmount} className="ui-gap-top">
        <Field label="What one tap saves (₹)" value={amount} onChange={(e) => (setAmount(e.target.value), setError(''))} inputMode="decimal" placeholder="Not set" error={error || undefined} />
        <Button kind="primary" block type="submit">
          Save amount
        </Button>
        {amountSet && (
          <Button kind="link" block onClick={onClearAmount} className="ui-gap-top">
            Go back to the amount from my entries
          </Button>
        )}
      </form>
      <Button kind="danger" block onClick={onRemove} className="ui-gap-top">
        Remove from the chips
      </Button>
    </Sheet>
  );
}

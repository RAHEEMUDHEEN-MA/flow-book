import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { pressKey } from './keypadInput';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'];

/** The app's own number pad, with Save down the side. `ready`: there is an amount to save. */
export function Keypad({
  onChange,
  onSave,
  ready,
  disabled = false,
}: {
  /** Given as a change to the latest digits, so taps faster than a redraw are not lost. */
  onChange: Dispatch<SetStateAction<string>>;
  onSave: () => void;
  ready: boolean;
  disabled?: boolean;
}): ReactElement {
  return (
    <div className="ui-pad">
      {KEYS.map((k, n) => (
        <button type="button" key={k} className="ui-key" style={{ gridColumn: (n % 3) + 1 }} disabled={disabled} onClick={() => onChange((digits) => pressKey(digits, k))}>
          {k}
        </button>
      ))}
      <button type="button" className="ui-key" aria-label="Delete last digit" disabled={disabled} onClick={() => onChange((digits) => pressKey(digits, 'back'))}>
        ⌫
      </button>
      <button type="button" className="ui-key ui-key-save" data-ready={ready || undefined} disabled={disabled} onClick={onSave}>
        Save
      </button>
    </div>
  );
}

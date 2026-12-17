import type { Dispatch, ReactElement, ReactNode, SetStateAction } from 'react';
import { pressKey } from './keypadInput';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'];

/**
 * The app's own number pad: digits on the page, and a wide Save button that says what it will save. `ready`: there is
 * an amount to save. `saveLabel` is that sentence, such as "Save ₹120".
 */
export function Keypad({
  onChange,
  onSave,
  ready,
  saveLabel = 'Save',
  disabled = false,
  lead,
}: {
  /** Given as a change to the latest digits, so taps faster than a redraw are not lost. */
  onChange: Dispatch<SetStateAction<string>>;
  onSave: () => void;
  ready: boolean;
  saveLabel?: string;
  disabled?: boolean;
  /** Sits beside Save, in the same row: what the save goes into. */
  lead?: ReactNode;
}): ReactElement {
  return (
    <>
      <div className="ui-pad" role="group" aria-label="Amount">
        {KEYS.map((k) => (
          <button type="button" key={k} className="ui-key" disabled={disabled} onClick={() => onChange((digits) => pressKey(digits, k))}>
            {k}
          </button>
        ))}
        <button type="button" className="ui-key" aria-label="Delete last digit" disabled={disabled} onClick={() => onChange((digits) => pressKey(digits, 'back'))}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7 6-7z" />
            <path d="M12.5 10l4 4M16.5 10l-4 4" />
          </svg>
        </button>
      </div>
      <div className="ui-save-row">
        {lead}
        <button type="button" className="ui-save" data-ready={ready || undefined} disabled={disabled} onClick={onSave}>
          {saveLabel}
        </button>
      </div>
    </>
  );
}

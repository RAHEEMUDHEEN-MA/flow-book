import type { ButtonHTMLAttributes, ReactElement } from 'react';

/**
 * A frequent expense: the word, and its usual amount when one tap would log it. `other` is the way to a new word.
 * With `aria-pressed` it is a choice, such as a category in the edit sheet.
 */
export function Chip({
  word,
  amount,
  other = false,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { word: string; amount?: string; other?: boolean }): ReactElement {
  return (
    <button type="button" {...rest} className={`ui-chip ${other ? 'ui-chip-other' : ''} ${className}`}>
      <span className="ui-chip-word">{word}</span>
      {amount && <small>{amount}</small>}
    </button>
  );
}

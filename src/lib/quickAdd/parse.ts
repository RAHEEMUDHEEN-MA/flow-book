// Reads one quick-add line, such as "120 chai" or "+5000 salary", into an entry.
//
// Pure: no dates, storage or network, so it is easy to test (parse.test.ts). The caller adds the date, book and tags.
//
// Rules (PLAN.md, "Quick add"):
// - The amount is a number at the start of the line, otherwise a number at the end. Other numbers stay in the
//   description, so "120 chai 2 cups" is Rs 120 for "chai 2 cups".
// - "+" means income. "-" or no sign means expense.
// - Also understood: a rupee sign or "rs" before or after the number (₹120, rs 120, 120rs, 120/-), Indian and
//   international commas (1,20,000 and 1,200,000), and "k" for thousand (2k, 1.5k).
// - At most two decimal places are typed, so every amount is a whole number of paise.
// - A number glued to a word ("120chai") is not an amount: "2kg" and "120rs" make guessing unsafe.

export type EntryType = 'income' | 'expense';

export type QuickAddError =
  /** Nothing typed. */
  | 'empty'
  /** No number at the start or the end of the line. */
  | 'no-amount'
  /** The amount is zero. */
  | 'zero-amount'
  /** More than two decimal places, such as 99.505. */
  | 'too-many-decimals'
  /** More than MAX_AMOUNT_PAISE. */
  | 'too-large';

export type QuickAddResult =
  | { ok: true; type: EntryType; amountPaise: number; description: string }
  | { ok: false; error: QuickAddError };

/** Rs 100 crore. Anything bigger is a typing mistake, and it keeps every amount a safe integer. */
export const MAX_AMOUNT_PAISE = 100_000_000_000;

const SIGN = String.raw`([+\-−])?`;
const CURRENCY = String.raw`(?:₹|rs\.?|inr)`;
// Grouped with commas (international 1,200,000 or Indian 1,20,000), or plain digits; then optional decimals.
const NUMBER = String.raw`(\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3}|\d+)(?:\.(\d+))?`;
const AMOUNT = String.raw`${SIGN}\s*(?:${CURRENCY}\s*)?${NUMBER}(k)?(?:\s*(?:${CURRENCY}|/-))?`;

/** The amount at the start of the line, followed by a space or the end. */
const AT_START = new RegExp(String.raw`^${AMOUNT}(?=\s|$)`, 'i');
/** The amount at the end of the line, after a space. */
const AT_END = new RegExp(String.raw`\s${AMOUNT}$`, 'i');

/** Separators people type between the amount and the words: "120 - chai", "chai: 120". */
const EDGE_SEPARATORS = /^[\s\-–—:,]+|[\s\-–—:,]+$/g;

type Amount = { ok: true; amountPaise: number } | { ok: false; error: QuickAddError };

/** Whole paise from the typed digits, without floating point (19.99 must be 1999, not 1998.9999…). */
const toPaise = (whole: string, decimals: string | undefined, thousands: boolean): Amount => {
  const digits = whole.replace(/,/g, '');
  const fraction = decimals ?? '';
  if (fraction.length > 2) return { ok: false, error: 'too-many-decimals' };
  // Longer than this is over MAX_AMOUNT_PAISE however it is read, and could lose precision as a Number.
  if (digits.replace(/^0+/, '').length > 12) return { ok: false, error: 'too-large' };
  let paise = Number(digits) * 100 + Number(fraction.padEnd(2, '0'));
  if (thousands) paise *= 1000;
  if (paise === 0) return { ok: false, error: 'zero-amount' };
  if (paise > MAX_AMOUNT_PAISE) return { ok: false, error: 'too-large' };
  return { ok: true, amountPaise: paise };
};

export const parseQuickAdd = (input: string): QuickAddResult => {
  // NFKC turns full-width digits into plain ones and "₨" into "Rs".
  const text = input.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!text) return { ok: false, error: 'empty' };

  const match = AT_START.exec(text) ?? AT_END.exec(text);
  if (!match) return { ok: false, error: 'no-amount' };

  const [found, sign, whole, decimals, thousands] = match;
  const amount = toPaise(whole, decimals, Boolean(thousands));
  if (!amount.ok) return amount;

  const rest = text.slice(0, match.index) + text.slice(match.index + found.length);
  return {
    ok: true,
    type: sign === '+' ? 'income' : 'expense',
    amountPaise: amount.amountPaise,
    description: rest.replace(EDGE_SEPARATORS, '').replace(/\s+/g, ' '),
  };
};

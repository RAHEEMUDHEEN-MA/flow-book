// Money is stored as whole paise. These turn it into text for the screen.

const rupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** 12000000 → "₹1,20,000", 9950 → "₹99.50". */
export const formatPaise = (paise: number): string => {
  const abs = Math.abs(paise);
  const fraction = abs % 100;
  const tail = fraction ? `.${String(fraction).padStart(2, '0')}` : '';
  return `${paise < 0 ? '−' : ''}₹${rupees.format(Math.floor(abs / 100))}${tail}`;
};

/** For an input box: 9950 → "99.50", 12000 → "120". The reverse is parseQuickAdd. */
export const paiseToInput = (paise: number): string =>
  paise % 100 ? (paise / 100).toFixed(2) : String(paise / 100);

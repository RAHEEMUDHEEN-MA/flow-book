/** What the amount becomes after a key. A key that would make it impossible is ignored. */
export const pressKey = (digits: string, key: string): string => {
  if (key === 'back') return digits.slice(0, -1);
  const next = digits === '0' && key !== '.' ? key : digits + key;
  if (!/^\d{0,9}(\.\d{0,2})?$/.test(next)) return digits;
  return next.startsWith('.') ? `0${next}` : next;
};

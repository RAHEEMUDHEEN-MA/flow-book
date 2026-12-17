// Recovery codes: the only way back into a guest account. 16 characters of Crockford base32 is 80 random bits, so
// the code is a password in its own right. Only its hash is stored.

import { createHash, randomBytes } from 'node:crypto';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const LENGTH = 16;

/** For example "7K2M-9QXD-4FHT-B8NR". */
export const newCode = (): string => {
  const bytes = randomBytes(LENGTH);
  const chars = Array.from(bytes, (b) => ALPHABET[b % 32]);
  return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join('')).join('-');
};

/** What a person types: any case, with or without dashes and spaces, O for 0, I or L for 1. Null if it can't be a code. */
export const normalizeCode = (typed: string): string | null => {
  const code = typed
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  return code.length === LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
};

export const hashCode = (normalized: string): string => createHash('sha256').update(`flowbook-recovery:${normalized}`).digest('hex');

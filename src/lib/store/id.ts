/**
 * A random ID made on the phone. crypto.randomUUID exists only on HTTPS and localhost, so a phone opening the dev
 * server by IP address needs the getRandomValues form.
 */
export const newId = (): string =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

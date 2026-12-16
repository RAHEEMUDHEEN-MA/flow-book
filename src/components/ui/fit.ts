/** The hero size, shrinking long amounts to fit a 360px screen instead of wrapping. */
export const fit = (text: string): string =>
  `min(var(--text-hero), ${30 / Math.max(text.length, 1)}rem, ${150 / Math.max(text.length, 1)}vw)`;

/** Long amounts shrink to fit 360px instead of wrapping. */
export const fit = (text: string) => `min(var(--text-hero, 5rem), ${30 / Math.max(text.length, 1)}rem, ${150 / Math.max(text.length, 1)}vw)`;

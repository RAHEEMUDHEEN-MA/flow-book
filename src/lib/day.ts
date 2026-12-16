// Days are computed in India time, wherever the phone is. Times are stored as UTC milliseconds.

const TIME_ZONE = 'Asia/Kolkata';

const keyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const labelFormat = new Intl.DateTimeFormat('en-IN', { timeZone: TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short' });
const timeFormat = new Intl.DateTimeFormat('en-IN', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' });

/** "2026-12-16" for the India day the moment falls in. */
export const dayKey = (ms: number): string => keyFormat.format(ms);

export const dayLabel = (ms: number, now: number): string => {
  if (dayKey(ms) === dayKey(now)) return 'Today';
  if (dayKey(ms) === dayKey(now - 86_400_000)) return 'Yesterday';
  return labelFormat.format(ms);
};

export const timeLabel = (ms: number): string => timeFormat.format(ms);

// India has no daylight saving, so a fixed offset turns <input type="datetime-local"> text into a moment and back.
const OFFSET = '+05:30';
const OFFSET_MS = 5.5 * 3_600_000;

export const toDateInput = (ms: number): string => new Date(ms + OFFSET_MS).toISOString().slice(0, 16);

export const fromDateInput = (value: string): number => Date.parse(`${value}:00${OFFSET}`);

/** A date an entry can have. A half-typed year (0026) would otherwise be saved, and the server refuses it. */
export const isSensibleDate = (ms: number, now: number): boolean => ms >= Date.parse('2000-01-01T00:00:00Z') && ms <= now + 366 * 86_400_000;

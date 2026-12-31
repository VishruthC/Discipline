/**
 * Calendar-day helpers for reports and follow-up tracking.
 *
 * Dates in this application are recorded as calendar days (a meeting on
 * 2026-10-27 happened on that day, not at an instant). Comparing day strings
 * avoids the timezone drift that comes from parsing "2026-10-27" as UTC
 * midnight and then displaying it in a local timezone.
 */

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})/;

/** The day a stored value refers to, as YYYY-MM-DD, or null if unreadable. */
export function normaliseDay(value?: string | null): string | null {
  if (!value) return null;
  const match = DAY_PATTERN.exec(String(value).trim());
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return todayDay(parsed);
}

/** Today as the user's calendar sees it (local time, not UTC). */
export function todayDay(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function utcMs(day: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Whole days from `fromDay` to `toDay`; negative when `toDay` is earlier. */
export function daysBetween(fromDay: string, toDay: string): number | null {
  const from = utcMs(fromDay);
  const to = utcMs(toDay);
  if (from === null || to === null) return null;
  return Math.round((to - from) / 86_400_000);
}

/** Shifts a day by a number of days, staying on the calendar. */
export function addDays(day: string, days: number): string | null {
  const base = utcMs(day);
  if (base === null) return null;
  const shifted = new Date(base + days * 86_400_000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const date = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
}

/** First day of the month a day belongs to. */
export function startOfMonth(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

/**
 * First day of the Indian academic year a day belongs to.
 * The academic year runs June 1 to May 31.
 */
export function startOfAcademicYear(day: string): string {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  return month >= 6 ? `${year}-06-01` : `${year - 1}-06-01`;
}

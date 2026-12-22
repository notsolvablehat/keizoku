/**
 * Calendar dates are "YYYY-MM-DD" strings in the person's own time zone. Maths on them goes through
 * UTC midnights, so daylight saving and the server's zone never shift a day.
 */

export type ISODate = string;

/** Today in the device's time zone (or a given one). */
export function todayISO(timeZone?: string, now: Date = new Date()): ISODate {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function toUTC(iso: ISODate): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(iso: ISODate, n: number): ISODate {
  const t = toUTC(iso);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** Whole days from a to b (b − a). */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86_400_000);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayMon0(iso: ISODate): number {
  return (toUTC(iso).getUTCDay() + 6) % 7;
}

export function monthKey(iso: ISODate): string {
  return iso.slice(0, 7);
}

export function nextMonthKey(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

export function prevMonthKey(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export function daysInMonth(key: string): number {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function isValidISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toUTC(s).toISOString().slice(0, 10) === s;
}

const fmt = (iso: ISODate, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts }).format(toUTC(iso));

/** "Monday, 21 Dec" */
export const longDay = (iso: ISODate) => fmt(iso, { weekday: "long", day: "numeric", month: "short" });
/** "21 Dec" */
export const shortDay = (iso: ISODate) => fmt(iso, { day: "numeric", month: "short" });
/** "Dec" */
export const monthShort = (iso: ISODate) => fmt(iso, { month: "short" });
/** "December 2026" */
export const monthLong = (iso: ISODate) => fmt(iso, { month: "long", year: "numeric" });
/** "1 Jan" for the first of the month after `iso`. */
export const firstOfNextMonth = (iso: ISODate) => shortDay(`${nextMonthKey(monthKey(iso))}-01`);

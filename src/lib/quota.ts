import { daysInMonth, monthKey, nextMonthKey, prevMonthKey, type ISODate } from "./dates";
import type { Borrow, Quota, Usage } from "./types";

/** Monthly app pools. Borrowing X minutes now costs 2X from next month. */

export const BORROW_RATE = 2;
export const MIN_HOURS = 1;
export const MAX_HOURS = 99;

/** Minutes one borrow adds now; it costs BORROW_RATE times as much next month. At most MAX_BORROW a month. */
export const BORROW_STEP = 15;
export const MAX_BORROW = 60;

/** The monthly number that applies in `month`: a raise counts only from the month it starts. */
export const minutesIn = (q: Quota, month: string) =>
  q.raisedMinutes && q.raisedFrom && month >= q.raisedFrom ? q.raisedMinutes : q.monthlyMinutes;

/** A raise still waiting for its month, or null. */
export const pendingRaise = (q: Quota, month: string) =>
  q.raisedMinutes && q.raisedFrom && q.raisedFrom > month ? q.raisedMinutes : null;

/** This month's pool: pro-rated in the month it was set up, plus what was borrowed this month, minus double what was borrowed last month. */
export function poolForMonth(q: Quota, borrows: Borrow[], month: string): number {
  let base = minutesIn(q, month);
  if (monthKey(q.startedOn) === month) base = prorate(base, q.startedOn);
  else if (monthKey(q.startedOn) > month) return 0;
  const owed = borrowedIn(borrows, q.id, prevMonthKey(month)) * BORROW_RATE;
  return Math.max(0, base - owed) + borrowedIn(borrows, q.id, month);
}

/** Minutes left for the rest of a month that started on `from` (that day included). */
export function prorate(monthlyMinutes: number, from: ISODate): number {
  const total = daysInMonth(monthKey(from));
  const left = total - Number(from.slice(8, 10)) + 1;
  return Math.round((monthlyMinutes * left) / total);
}

export const borrowedIn = (borrows: Borrow[], quotaId: string, month: string) =>
  borrows.filter((b) => b.quotaId === quotaId && b.month === month).reduce((s, b) => s + b.minutes, 0);

/** Minutes the phone counted for a quota's app in a month (YYYY-MM). */
export const usedInMonth = (usage: Usage[], quotaId: string, month: string) =>
  usage.filter((u) => u.quotaId === quotaId && u.date.startsWith(month)).reduce((s, u) => s + u.minutes, 0);

/** Minutes counted on one day. */
export const usedOn = (usage: Usage[], quotaId: string, date: ISODate) =>
  usage.find((u) => u.quotaId === quotaId && u.date === date)?.minutes ?? 0;

/** Next month's pool after this month's borrowing. */
export const nextMonthPool = (q: Quota, borrows: Borrow[], month: string) =>
  Math.max(0, minutesIn(q, nextMonthKey(month)) - borrowedIn(borrows, q.id, month) * BORROW_RATE);

/** About how many minutes a day a pool allows over `days` days. */
export const perDay = (minutes: number, days: number) => (days <= 0 ? 0 : Math.round(minutes / days));

/** "8h", "7h 40m", "40m" */
export function formatMinutes(m: number): string {
  const h = Math.floor(m / 60), r = Math.round(m % 60);
  if (h === 0) return `${r}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
}

/** The advice line under the hour picker. */
export function poolAdvice(hours: number, lastMonthHours: number | null): string {
  if (lastMonthHours === null) return "Start a little under what feels comfortable. You can change it next month.";
  if (hours >= lastMonthHours) return "That\u2019s more than you used last month. Bold strategy.";
  if (hours <= 2) return `${hours} hour${hours === 1 ? "" : "s"} a month? Respect. The lock screen will be seeing you.`;
  return `${lastMonthHours - hours}h less than last month. A good first squeeze.`;
}

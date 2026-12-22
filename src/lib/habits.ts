import { addDays, diffDays, weekdayMon0, type ISODate } from "./dates";
import type { CheckIn, CheckKind, DoneKind, Habit } from "./types";

/** Pure rules for habits, days, streaks and history. Every screen and the tests use these. */

export const EVERY_DAY = 127;
export const SOFT_LIMIT = 5;
export const HARD_LIMIT = 12;
export const MILESTONES = [7, 30, 100, 365];
/** How far back history reaches: the 16-week graph plus room for a "best streak". */
export const HISTORY_DAYS = 140;

export const isScheduledDay = (days: number, iso: ISODate) => ((days >> weekdayMon0(iso)) & 1) === 1;

/** A habit counts on a day if it existed then, wasn't archived yet, and that weekday is picked. */
export const countsOn = (h: Habit, iso: ISODate) =>
  h.startedOn <= iso && (h.archivedOn === null || iso < h.archivedOn) && isScheduledDay(h.days, iso);

/** Where a habit sits: Wake up first, Bedtime last, the person's own in their order between. */
const rank = (h: Habit) => (h.fixed === "wake" ? -1 : h.fixed === "sleep" ? 1 : 0);

export const activeHabits = (habits: Habit[]) =>
  habits.filter((h) => h.archivedOn === null).sort((a, b) => rank(a) - rank(b) || a.position - b.position);

/** The habits a person added themselves: the ones the limit of 5 counts, and the only ones they can reorder or remove. */
export const ownHabits = (habits: Habit[]) => activeHabits(habits).filter((h) => !h.fixed);

/** The two habits every person has, made on first load. They can be edited (times, versions, days) but not removed. */
export const FIXED_HABITS = {
  wake: { name: "Wake up", full: "Up by 7:00 am", min: "Out of bed at the first alarm", reminder: "07:00" },
  sleep: { name: "Bedtime", full: "Lights out by 11:00 pm", min: "Phone away once I'm in bed", reminder: "22:30" },
} as const;

export type CheckIndex = Map<string, CheckKind>;
const key = (habitId: string, date: ISODate) => `${habitId}|${date}`;

export function indexChecks(checks: CheckIn[]): CheckIndex {
  const m: CheckIndex = new Map();
  for (const c of checks) m.set(key(c.habitId, c.date), c.kind);
  return m;
}

/** What was recorded for a habit on a day: done (full or min), missed, or nothing yet. */
export const statusOf = (idx: CheckIndex, habitId: string, date: ISODate): CheckKind | null => idx.get(key(habitId, date)) ?? null;

/** How a habit was done that day, or null when it wasn't (nothing recorded, or marked missed). */
export const checkOf = (idx: CheckIndex, habitId: string, date: ISODate): DoneKind | null => {
  const k = statusOf(idx, habitId, date);
  return k === "missed" ? null : k;
};

export type DayProgress = { total: number; done: number; full: number; kept: boolean | null };

/** kept: null when nothing was asked of that day, else whether every habit got at least its minimum. */
export function dayProgress(habits: Habit[], idx: CheckIndex, iso: ISODate): DayProgress {
  let total = 0, done = 0, full = 0;
  for (const h of habits) {
    if (!countsOn(h, iso)) continue;
    total++;
    const k = checkOf(idx, h.id, iso);
    if (k) done++;
    if (k === "full") full++;
  }
  return { total, done, full, kept: total === 0 ? null : done === total };
}

/** Today's habits in order, with what's been recorded: done (full/min), missed, or nothing yet (null). */
export function todayList(habits: Habit[], idx: CheckIndex, today: ISODate) {
  return activeHabits(habits)
    .filter((h) => countsOn(h, today))
    .map((h) => ({ habit: h, kind: statusOf(idx, h.id, today) }));
}

/** The first of today's habits with nothing recorded yet. */
export function nextUp(habits: Habit[], idx: CheckIndex, today: ISODate): Habit | null {
  return todayList(habits, idx, today).find((r) => r.kind === null)?.habit ?? null;
}

/**
 * Days kept in a row, ending today. Today only adds once it's kept; an unfinished today doesn't break
 * the streak. Days with nothing scheduled are skipped.
 */
export function currentStreak(habits: Habit[], idx: CheckIndex, today: ISODate, lookback = 400): number {
  let n = 0;
  const t = dayProgress(habits, idx, today);
  if (t.kept) n++;
  for (let i = 1; i <= lookback; i++) {
    const p = dayProgress(habits, idx, addDays(today, -i));
    if (p.kept === null) continue;
    if (!p.kept) break;
    n++;
  }
  return n;
}

/** The longest run of kept days between `from` and `today`. */
export function bestStreak(habits: Habit[], idx: CheckIndex, from: ISODate, today: ISODate): number {
  let best = 0, run = 0;
  for (let d = from; d <= today; d = addDays(d, 1)) {
    const p = dayProgress(habits, idx, d);
    if (p.kept === null) continue;
    if (p.kept) best = Math.max(best, ++run);
    else if (d !== today) run = 0;
  }
  return best;
}

/** Yesterday was asked for and not kept, and today isn't kept yet: "don't miss twice". */
export function missedYesterday(habits: Habit[], idx: CheckIndex, today: ISODate): boolean {
  if (dayProgress(habits, idx, today).kept) return false;
  return dayProgress(habits, idx, addDays(today, -1)).kept === false;
}

/**
 * The day after the most recent double miss (two scheduled days in a row not kept), or the first day
 * anything was scheduled if there never was one. Null when there's no history.
 */
export function neverMissedTwiceSince(habits: Habit[], idx: CheckIndex, from: ISODate, today: ISODate): ISODate | null {
  let first: ISODate | null = null;
  let lastMiss: ISODate | null = null;
  let since: ISODate | null = null;
  for (let d = from; d < today; d = addDays(d, 1)) {
    const p = dayProgress(habits, idx, d);
    if (p.kept === null) continue;
    first ??= d;
    if (!p.kept) {
      if (lastMiss !== null) since = addDays(d, 1);
      lastMiss = d;
    } else {
      lastMiss = null;
    }
  }
  return since ?? first;
}

export type HeatCell = { date: ISODate; done: number; total: number; future: boolean };

/** `weeks` columns ending with the current week, Monday first. */
export function heatmap(habits: Habit[], idx: CheckIndex, today: ISODate, weeks = 16): HeatCell[] {
  const start = addDays(today, -weekdayMon0(today) - (weeks - 1) * 7);
  const cells: HeatCell[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const date = addDays(start, i);
    const future = date > today;
    const p = future ? { done: 0, total: 0 } : dayProgress(habits, idx, date);
    cells.push({ date, done: p.done, total: p.total, future });
  }
  return cells;
}

/** 0–5 shade for a heat cell (share of the day done). */
export function heatLevel(c: HeatCell): number {
  if (c.future || c.total === 0 || c.done === 0) return 0;
  return Math.max(1, Math.round((c.done / c.total) * 5));
}

/** Check-ins and scheduled days per habit over the last `days` days (today included). */
export function habitTally(h: Habit, idx: CheckIndex, today: ISODate, days = 30) {
  let done = 0, asked = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i);
    if (!countsOn(h, d)) continue;
    asked++;
    if (checkOf(idx, h.id, d)) done++;
  }
  return { done, asked };
}

export function nextMilestone(streak: number): number {
  return MILESTONES.find((m) => m > streak) ?? Math.ceil((streak + 1) / 365) * 365;
}

/** The last 7 days, oldest first, for the streak card's dots. */
export function lastWeek(habits: Habit[], idx: CheckIndex, today: ISODate) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    return { date, today: i === 6, ...dayProgress(habits, idx, date) };
  });
}

export const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
export const weekdayLetter = (iso: ISODate) => DAY_LETTERS[weekdayMon0(iso)];
export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function describeDays(days: number): string {
  if (days === EVERY_DAY) return "Every day";
  if (days === 31) return "Weekdays";
  if (days === 96) return "Weekends";
  return DAY_NAMES.filter((_, i) => (days >> i) & 1).map((n) => n.slice(0, 3)).join(", ");
}

export const daysSince = (from: ISODate, to: ISODate) => diffDays(from, to);

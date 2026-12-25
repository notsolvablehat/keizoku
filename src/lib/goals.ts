import { addDays, addMonths, diffDays, type ISODate } from "./dates";
import { checkOf, countsOn, type CheckIndex } from "./habits";
import type { Goal, Habit } from "./types";

/** Pure rules for goals. A goal runs from `startedOn` to `endsOn`; its last day still counts, and the question comes the morning after. */

export const MAX_OPEN_GOALS = 10;
/** Two years, and a leap day. */
export const MAX_GOAL_DAYS = 731;

export type SpanUnit = "days" | "weeks" | "months";
export type Span = { count: number; unit: SpanUnit };
export const SPANS: (Span & { label: string })[] = [
  { count: 1, unit: "weeks", label: "1 week" },
  { count: 2, unit: "weeks", label: "2 weeks" },
  { count: 1, unit: "months", label: "1 month" },
  { count: 3, unit: "months", label: "3 months" },
  { count: 6, unit: "months", label: "6 months" },
];
export const SPAN_MAX: Record<SpanUnit, number> = { days: 90, weeks: 52, months: 24 };

/** The last day of a goal given this long from `from`. */
export const endOf = (from: ISODate, { count, unit }: Span): ISODate =>
  unit === "months" ? addMonths(from, count) : addDays(from, count * (unit === "weeks" ? 7 : 1));

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** How a length reads, the way people would say it ("3 months", "2 weeks", "10 days"), and how many steps to draw: days up to three weeks, then weeks, then months past a year. */
export function lengthOf(from: ISODate, to: ISODate): { steps: number; text: string } {
  const days = Math.max(1, diffDays(from, to));
  const months = Math.round(days / 30.44);
  const text =
    days % 7 === 0 ? plural(days / 7, "week")
    : months > 0 && addMonths(from, months) === to ? plural(months, "month")
    : days <= 60 ? plural(days, "day")
    : days <= 371 ? plural(Math.round(days / 7), "week")
    : plural(months, "month");
  return { steps: days <= 21 ? days : days <= 371 ? Math.ceil(days / 7) : months, text };
}

/** "Your 3 months are up" */
export function timeUp(g: Goal): string {
  const { text } = lengthOf(g.startedOn, g.endsOn);
  return `Your ${text} ${text.startsWith("1 ") ? "is" : "are"} up`;
}

/** Open goals, the nearest date first. */
export const openGoals = (goals: Goal[]) => goals.filter((g) => !g.outcome).sort((a, b) => (a.endsOn < b.endsOn ? -1 : a.endsOn > b.endsOn ? 1 : 0));

/** The last day has passed and nobody has answered yet. */
export const isWaiting = (g: Goal, today: ISODate) => !g.outcome && g.endsOn < today;

export function daysLeft(g: Goal, today: ISODate): string {
  const n = diffDays(today, g.endsOn);
  return n < 0 ? "Time\u2019s up" : n === 0 ? "Last day" : `${plural(n, "day")} left`;
}

/** The person's current habits for a goal. */
export const habitsOf = (g: Goal, habits: Habit[]) => habits.filter((h) => h.goalId === g.id && !h.archivedOn);

export type GoalBar = { share: number; state: "past" | "now" | "ahead" };

/**
 * How it's going: on how many of the days so far at least one of the goal's habits got done, and one bar per
 * week (per day for goals of three weeks or less). Days nothing was asked don't count; an open today only adds.
 */
export function goalProgress(g: Goal, habits: Habit[], idx: CheckIndex, today: ISODate) {
  const mine = habits.filter((h) => h.goalId === g.id);
  const length = diffDays(g.startedOn, g.endsOn);
  const daily = length <= 21;
  const size = daily ? 1 : 7;
  const count = daily ? length + 1 : Math.ceil(length / 7);
  const bars = Array.from({ length: count }, () => ({ shown: 0, asked: 0 }));
  let shown = 0, asked = 0;
  for (let i = 0; i <= length; i++) {
    const day = addDays(g.startedOn, i);
    const due = mine.filter((h) => countsOn(h, day));
    if (!due.length) continue;
    // The last day of a whole number of weeks joins the last bar instead of starting a sliver of its own.
    const bar = bars[Math.min(count - 1, Math.floor(i / size))];
    bar.asked++;
    if (day > today) continue;
    const done = due.some((h) => checkOf(idx, h.id, day));
    if (done) { shown++; bar.shown++; }
    if (done || day < today) asked++;
  }
  const at = Math.min(count - 1, Math.floor(Math.max(0, diffDays(g.startedOn, today)) / size));
  const over = today > g.endsOn;
  return {
    shown,
    asked,
    daily,
    count,
    /** 1-based: "Week 7 of 12". */
    at: at + 1,
    bars: bars.map((b, i): GoalBar => ({ share: b.asked ? b.shown / b.asked : 0, state: over || i < at ? "past" : i === at ? "now" : "ahead" })),
  };
}

/** Splits a list of habits into its open goals (nearest date first) and the rest. Goals without a habit in the list are left out. */
export function groupByGoal<T extends { habit: Habit }>(list: T[], goals: Goal[]) {
  const open = openGoals(goals);
  const ids = new Set(open.map((g) => g.id));
  return {
    groups: open.map((goal) => ({ goal, items: list.filter((r) => r.habit.goalId === goal.id) })).filter((g) => g.items.length > 0),
    rest: list.filter((r) => !r.habit.goalId || !ids.has(r.habit.goalId)),
  };
}

import { z } from "zod";
import { isValidISODate } from "./dates";
import { HARD_LIMIT, SOFT_LIMIT } from "./habits";
import { MAX_HOURS, MIN_HOURS } from "./quota";

/** Input shapes for every write, shared by the forms and the API (which re-checks everything). */

const isoDate = z.string().refine(isValidISODate, "Not a date");
const androidPackage = z.string().max(200).regex(/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/, "Not an Android app id");

export const habitInput = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(40),
  full: z.string().trim().max(80).nullable().transform((v) => (v ? v : null)),
  min: z.string().trim().min(1).max(80),
  days: z.number().int().min(1).max(127),
  reminder: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
  focus: z.boolean(),
  /** The goal it works towards; null for none. Left out (older apps): stays as it is. */
  goalId: z.uuid().nullable().optional(),
  today: isoDate,
  /** Set when the person saw the over-five sheet and chose to add it anyway. */
  overLimit: z.boolean().optional(),
});
export type HabitInput = z.input<typeof habitInput>;

export const mutations = {
  saveHabit: habitInput,
  archiveHabit: z.object({ id: z.uuid(), today: isoDate }),
  moveHabit: z.object({ id: z.uuid(), dir: z.enum(["up", "down"]) }),
  /** The full new order of the active habits, first to last. */
  reorderHabits: z.object({ ids: z.array(z.uuid()).min(1).max(20) }),
  checkIn: z.object({ habitId: z.uuid(), date: isoDate, kind: z.enum(["full", "min", "missed"]) }),
  undoCheckIn: z.object({ habitId: z.uuid(), date: isoDate }),
  setFloorDay: z.object({ date: isoDate, on: z.boolean() }),
  logFocus: z.object({ habitId: z.uuid(), date: isoDate, minutes: z.number().int().min(1).max(180) }),
  saveQuota: z.object({
    app: z.string().trim().min(1).max(40),
    hours: z.number().int().min(MIN_HOURS).max(MAX_HOURS),
    today: isoDate,
    /** The Android app to count, when it was picked on a phone. */
    package: androidPackage.optional(),
  }),
  /** Counted minutes from the phone; each entry replaces that day's number. */
  recordUsage: z.object({
    entries: z.array(z.object({ quotaId: z.uuid(), date: isoDate, minutes: z.number().int().min(0).max(1440) })).min(1).max(400),
  }),
  deleteQuota: z.object({ id: z.uuid(), today: isoDate }),
  /** A new goal, or (with an id) a new name or date for an open one. */
  saveGoal: z.object({ id: z.uuid().optional(), name: z.string().trim().min(1).max(60), endsOn: isoDate, today: isoDate }),
  /** The answer to "Did you get there?" Its habits stay. */
  closeGoal: z.object({ id: z.uuid(), outcome: z.enum(["reached", "dropped"]), today: isoDate }),
  /** 15 more minutes now, 30 fewer next month. */
  borrowQuota: z.object({ id: z.uuid(), today: isoDate }),
} as const;

export type MutationName = keyof typeof mutations;
export type MutationInput<N extends MutationName> = z.input<(typeof mutations)[N]>;

export type FieldErrors = Partial<Record<"name" | "full" | "min" | "days", string>>;

/** The form's checks, worded for people. Empty object = fine. */
export function habitIssues(
  input: { name: string; full: string; min: string; days: number },
  otherNames: string[],
): FieldErrors {
  const name = input.name.trim(), full = input.full.trim(), min = input.min.trim();
  const e: FieldErrors = {};
  if (!name) e.name = "Give your habit a name.";
  else if (name.length > 40) e.name = "Keep the name under 40 characters.";
  else if (otherNames.some((n) => n.toLowerCase() === name.toLowerCase())) e.name = `You already have \u201c${name}\u201d. Try another name.`;
  if (full.length > 80) e.full = "Keep it under 80 characters.";
  if (!min) e.min = "Add a minimum. It keeps the chain alive on bad days.";
  else if (/^(0|zero|nothing|none)$/i.test(min)) e.min = "Zero isn\u2019t a minimum. Try one push-up.";
  else if (min.length > 80) e.min = "Keep it under 80 characters.";
  else if (full && min.toLowerCase() === full.toLowerCase()) e.min = "Make the minimum smaller than the full version.";
  if (input.days === 0) e.days = "Pick at least one day.";
  return e;
}

/** A live hint under the name field, for the obvious loophole. */
export function habitJoke(name: string): string | null {
  return /scroll|reels|doom|tiktok|shorts/i.test(name) ? "Nice try. Scrolling gets a quota, not a habit." : null;
}

/** What to say before adding habit number `n` (1-based); null = just add it. */
export function overLimitMessage(n: number): { title: string; body: string } | null {
  if (n <= SOFT_LIMIT) return null;
  if (n > HARD_LIMIT) return { title: "That\u2019s the ceiling.", body: `${HARD_LIMIT} habits is the most Keizoku holds. Swap one out first.` };
  if (n === 6) return { title: "A sixth habit? Bold.", body: "Five tends to stick. Six tends to sink." };
  if (n === 7) return { title: "Seven habits. Are you a superhero?", body: "Every one you add makes the others harder to keep." };
  if (n >= 10) return { title: "This is a to-do list wearing a habit costume.", body: "Habits stick because there are few of them." };
  return { title: `Habit number ${n}.`, body: "More habits, more ways to miss. Sure about this one?" };
}

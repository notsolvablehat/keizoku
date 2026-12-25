import type { ISODate } from "./dates";

export type CheckKind = "full" | "min" | "missed";
/** A check-in that counts as done. */
export type DoneKind = "full" | "min";

export type Habit = {
  id: string;
  name: string;
  full: string | null;
  min: string;
  /** Bit 0 = Monday … bit 6 = Sunday. */
  days: number;
  reminder: string | null;
  focus: boolean;
  position: number;
  startedOn: ISODate;
  archivedOn: ISODate | null;
  /** The two built-in habits: always there, never removed, not counted in the limit of 5. */
  fixed: FixedHabit | null;
  /** The goal it works towards. It may be closed by now: use openGoalOf(). */
  goalId: string | null;
};

export type GoalOutcome = "reached" | "dropped";
/** Something to work towards until `endsOn` (the last day, which still counts). */
export type Goal = { id: string; name: string; startedOn: ISODate; endsOn: ISODate; outcome: GoalOutcome | null; closedOn: ISODate | null };

export type FixedHabit = "wake" | "sleep";

export type CheckIn = { habitId: string; date: ISODate; kind: CheckKind };
export type FocusSession = { id: string; habitId: string; date: ISODate; minutes: number };
export type Quota = { id: string; app: string; package: string | null; monthlyMinutes: number; startedOn: ISODate; strict: boolean; /** A raise waiting for its month (YYYY-MM): raising never adds time to the current month. */ raisedMinutes: number | null; raisedFrom: string | null };
/** A quota that was removed, remembered so the next one for that app stays. */
export type QuotaRemoval = { app: string; package: string | null; monthlyMinutes: number; removedOn: ISODate };
/** Minutes an app was open on one day, as counted on the phone. */
export type Usage = { quotaId: string; date: ISODate; minutes: number };
export type Borrow = { quotaId: string; month: string; minutes: number };

/** Everything the screens need, in one read (GET /api/state). */
export type AppState = {
  user: { name: string; email: string };
  today: ISODate;
  habits: Habit[];
  checks: CheckIn[];
  floorDays: ISODate[];
  focus: FocusSession[];
  quotas: Quota[];
  borrows: Borrow[];
  /** This month's and last month's counted minutes. */
  usage: Usage[];
  quotaRemovals: QuotaRemoval[];
  goals: Goal[];
};

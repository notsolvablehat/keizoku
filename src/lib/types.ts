import type { ISODate } from "./dates";

export type CheckKind = "full" | "min";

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
};

export type FixedHabit = "wake" | "sleep";

export type CheckIn = { habitId: string; date: ISODate; kind: CheckKind };
export type FocusSession = { id: string; habitId: string; date: ISODate; minutes: number };
export type Quota = { id: string; app: string; monthlyMinutes: number; startedOn: ISODate };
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
};

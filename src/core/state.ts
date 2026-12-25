import { and, asc, eq, gte, isNotNull, isNull, or, sql } from "drizzle-orm";
import * as s from "@/db/schema";
import { addDays, monthKey, prevMonthKey, type ISODate } from "@/lib/dates";
import { FIXED_HABITS, HISTORY_DAYS } from "@/lib/habits";
import type { AppState, FixedHabit } from "@/lib/types";
import type { Db } from "./db";

/** Everything one person's screens need, scoped to their id. The server and the phone both answer with this. */
export async function loadState(db: Db, user: { id: string; name: string; email: string }, today: ISODate): Promise<AppState> {
  await ensureFixedHabits(db, user.id, today);
  const since = addDays(today, -HISTORY_DAYS);
  const month = monthKey(today);
  const [habits, checks, floors, focus, quotas, borrows, usage, removals] = await Promise.all([
    db
      .select({
        id: s.habit.id, name: s.habit.name, full: s.habit.full, min: s.habit.min, days: s.habit.days,
        reminder: s.habit.reminder, focus: s.habit.focus, position: s.habit.position,
        startedOn: s.habit.startedOn, archivedOn: s.habit.archivedOn, fixed: s.habit.fixed,
      })
      .from(s.habit)
      .where(and(eq(s.habit.userId, user.id), or(isNull(s.habit.archivedOn), gte(s.habit.archivedOn, since))))
      .orderBy(asc(s.habit.position), asc(s.habit.createdAt)),
    db
      .select({ habitId: s.checkIn.habitId, date: s.checkIn.date, kind: s.checkIn.kind })
      .from(s.checkIn)
      .where(and(eq(s.checkIn.userId, user.id), gte(s.checkIn.date, since))),
    db
      .select({ date: s.floorDay.date })
      .from(s.floorDay)
      .where(and(eq(s.floorDay.userId, user.id), gte(s.floorDay.date, since))),
    db
      .select({ id: s.focusSession.id, habitId: s.focusSession.habitId, date: s.focusSession.date, minutes: s.focusSession.minutes })
      .from(s.focusSession)
      .where(and(eq(s.focusSession.userId, user.id), gte(s.focusSession.date, `${prevMonthKey(month)}-01`))),
    db
      .select({ id: s.quota.id, app: s.quota.app, package: s.quota.package, monthlyMinutes: s.quota.monthlyMinutes, startedOn: s.quota.startedOn, strict: s.quota.strict, raisedMinutes: s.quota.raisedMinutes, raisedFrom: s.quota.raisedFrom })
      .from(s.quota)
      .where(eq(s.quota.userId, user.id))
      .orderBy(asc(s.quota.createdAt)),
    db
      .select({ quotaId: s.quotaBorrow.quotaId, month: s.quotaBorrow.month, minutes: s.quotaBorrow.minutes })
      .from(s.quotaBorrow)
      .where(and(eq(s.quotaBorrow.userId, user.id), gte(s.quotaBorrow.month, prevMonthKey(month)))),
    db
      .select({ quotaId: s.quotaUsage.quotaId, date: s.quotaUsage.date, minutes: s.quotaUsage.minutes })
      .from(s.quotaUsage)
      .where(and(eq(s.quotaUsage.userId, user.id), gte(s.quotaUsage.date, `${prevMonthKey(month)}-01`))),
    db
      .select({ app: s.quotaRemoval.app, package: s.quotaRemoval.package, removedOn: s.quotaRemoval.removedOn })
      .from(s.quotaRemoval)
      .where(eq(s.quotaRemoval.userId, user.id))
      .orderBy(asc(s.quotaRemoval.createdAt)),
  ]);
  return {
    user: { name: user.name, email: user.email },
    today,
    habits: habits.map((h) => ({ ...h, fixed: h.fixed as FixedHabit | null })),
    checks,
    floorDays: floors.map((f) => f.date),
    focus,
    quotas,
    borrows,
    usage,
    quotaRemovals: removals,
  };
}

/**
 * Makes sure the person has Wake up and Bedtime. Usually one small read; the first time (a new account,
 * a fresh phone, after restoring an older backup) it adds them. A habit they already made with the same
 * name becomes the built-in one instead of a duplicate.
 */
export async function ensureFixedHabits(db: Db, userId: string, today: ISODate) {
  const have = await db.select({ fixed: s.habit.fixed }).from(s.habit).where(and(eq(s.habit.userId, userId), isNotNull(s.habit.fixed)));
  const missing = (Object.keys(FIXED_HABITS) as FixedHabit[]).filter((k) => !have.some((h) => h.fixed === k));
  for (const kind of missing) {
    const d = FIXED_HABITS[kind];
    const [adopted] = await db.update(s.habit).set({ fixed: kind, archivedOn: null })
      .where(and(eq(s.habit.userId, userId), isNull(s.habit.fixed), isNull(s.habit.archivedOn), sql`lower(${s.habit.name}) = lower(${d.name})`))
      .returning({ id: s.habit.id });
    if (adopted) continue;
    await db.insert(s.habit)
      .values({ userId, fixed: kind, name: d.name, full: d.full, min: d.min, reminder: d.reminder, position: kind === "wake" ? -1 : 1000, startedOn: today })
      .onConflictDoNothing();
  }
}

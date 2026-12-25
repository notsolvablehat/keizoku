import { and, asc, eq, gte, isNull, max, or, sql } from "drizzle-orm";
import type { z } from "zod";
import * as s from "@/db/schema";
import { diffDays, monthKey, nextMonthKey, todayISO, type ISODate } from "@/lib/dates";
import { HARD_LIMIT, SOFT_LIMIT } from "@/lib/habits";
import { BORROW_STEP, borrowedIn, MAX_BORROW, minutesIn } from "@/lib/quota";
import { habitIssues, mutations, type FieldErrors, type MutationName } from "@/lib/validate";
import type { Db } from "./db";
import { runUndo, type UndoStep } from "./undo";

/**
 * Every write Keizoku makes, shared by the server (Postgres) and the phone (PGlite). Each runs against
 * whichever database it is handed, for one user, and records how to undo itself. The callers add the
 * rest: the server checks the session and signs the undo steps into a token; the phone keeps them.
 */

/** What the screens get back. `undo` is a short-lived token for the `undo` action. */
export type MutationResult =
  | { ok: true; id?: string; undo?: string }
  | { ok: false; error: string; fields?: FieldErrors; code?: string };

/** A failure whose message is safe to show as is. */
export class UserError extends Error {
  constructor(message: string, public fields?: FieldErrors, public code?: string) {
    super(message);
  }
}

type Ctx = { db: Db; userId: string; undo: (...steps: UndoStep[]) => void };

/** Dates from the device: a day either side of today in UTC (time zones), and a couple of days back, no further. */
function nearToday(date: ISODate, back = 2) {
  const d = diffDays(todayISO("UTC"), date);
  if (d > 1 || d < -(back + 1)) throw new UserError("That date is too far from today.");
}

async function ownHabit(db: Db, userId: string, id: string) {
  const [h] = await db.select().from(s.habit).where(and(eq(s.habit.id, id), eq(s.habit.userId, userId)));
  if (!h) throw new UserError("That habit doesn't exist.");
  return h;
}

async function currentCheck(db: Db, userId: string, habitId: string, date: ISODate) {
  const [c] = await db.select({ kind: s.checkIn.kind }).from(s.checkIn)
    .where(and(eq(s.checkIn.habitId, habitId), eq(s.checkIn.userId, userId), eq(s.checkIn.date, date)));
  return c?.kind ?? null;
}

type Inputs = { [K in MutationName]: z.output<(typeof mutations)[K]> };
type Handlers = { [K in MutationName]: (ctx: Ctx, input: Inputs[K]) => Promise<string | void> };

const handlers: Handlers = {
  async saveHabit({ db, userId, undo }, input) {
    nearToday(input.today);
    const active = await db.select({ id: s.habit.id, name: s.habit.name, fixed: s.habit.fixed }).from(s.habit)
      .where(and(eq(s.habit.userId, userId), isNull(s.habit.archivedOn)));
    const others = active.filter((h) => h.id !== input.id).map((h) => h.name);
    const fields = habitIssues({ name: input.name, full: input.full ?? "", min: input.min, days: input.days }, others);
    if (Object.keys(fields).length) throw new UserError("Check the highlighted fields.", fields);
    const values = { name: input.name, full: input.full, min: input.min, days: input.days, reminder: input.reminder, focus: input.focus };
    if (input.id) {
      const h = await ownHabit(db, userId, input.id);
      if (h.archivedOn) throw new UserError("That habit was removed.");
      // The built-in habits keep their names.
      if (h.fixed) values.name = h.name;
      await db.update(s.habit).set(values).where(and(eq(s.habit.id, input.id), eq(s.habit.userId, userId)));
      undo({ op: "upd", table: "habit", id: h.id, set: { name: h.name, full: h.full, min: h.min, days: h.days, reminder: h.reminder, focus: h.focus } });
      return input.id;
    }
    // Wake up and Bedtime are extra: the limit counts only habits the person added.
    const n = active.filter((h) => !h.fixed).length + 1;
    if (n > HARD_LIMIT) throw new UserError(`Keizoku holds ${HARD_LIMIT} habits at most.`, undefined, "hard-limit");
    if (n > SOFT_LIMIT && !input.overLimit) throw new UserError("Over the soft limit.", undefined, "over-limit");
    const [{ top }] = await db.select({ top: max(s.habit.position) }).from(s.habit).where(eq(s.habit.userId, userId));
    const [row] = await db.insert(s.habit)
      .values({ ...values, userId, position: (top ?? -1) + 1, startedOn: input.today })
      .returning({ id: s.habit.id });
    undo({ op: "del", table: "habit", ids: [row.id] });
    return row.id;
  },

  async archiveHabit({ db, userId, undo }, { id, today }) {
    nearToday(today);
    const h = await ownHabit(db, userId, id);
    if (h.fixed) throw new UserError(`${h.name} stays. You can change its time or versions instead.`);
    if (h.archivedOn) return;
    // Archived from today: today no longer asks for it, past days keep counting it.
    const dropped = await db.select({ habitId: s.checkIn.habitId, date: s.checkIn.date, kind: s.checkIn.kind }).from(s.checkIn)
      .where(and(eq(s.checkIn.habitId, id), eq(s.checkIn.userId, userId), gte(s.checkIn.date, today)));
    await db.update(s.habit).set({ archivedOn: today }).where(and(eq(s.habit.id, id), eq(s.habit.userId, userId)));
    await db.delete(s.checkIn).where(and(eq(s.checkIn.habitId, id), eq(s.checkIn.userId, userId), gte(s.checkIn.date, today)));
    undo({ op: "upd", table: "habit", id, set: { archivedOn: null } }, { op: "ins", table: "checkIn", rows: dropped });
  },

  async moveHabit(ctx, { id, dir }) {
    const rows = await ctx.db.select({ id: s.habit.id }).from(s.habit)
      .where(and(eq(s.habit.userId, ctx.userId), isNull(s.habit.archivedOn), isNull(s.habit.fixed)))
      .orderBy(asc(s.habit.position), asc(s.habit.createdAt));
    const i = rows.findIndex((r) => r.id === id);
    const j = dir === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= rows.length) return;
    const ids = rows.map((r) => r.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await handlers.reorderHabits(ctx, { ids });
  },

  async reorderHabits({ db, userId, undo }, { ids }) {
    // runMutation already wraps every write in a transaction.
    // Wake up and Bedtime stay first and last; only the person's own habits are reordered.
    const rows = await db.select({ id: s.habit.id, position: s.habit.position }).from(s.habit)
      .where(and(eq(s.habit.userId, userId), isNull(s.habit.archivedOn), isNull(s.habit.fixed)));
    const mine = new Set(rows.map((r) => r.id));
    if (ids.length !== mine.size || new Set(ids).size !== ids.length || !ids.every((id) => mine.has(id))) {
      throw new UserError("Your habits changed. Refresh and try again.");
    }
    for (let k = 0; k < ids.length; k++) {
      await db.update(s.habit).set({ position: k }).where(and(eq(s.habit.id, ids[k]), eq(s.habit.userId, userId)));
    }
    undo(...rows.map((r) => ({ op: "upd" as const, table: "habit" as const, id: r.id, set: { position: r.position } })));
  },

  async checkIn({ db, userId, undo }, { habitId, date, kind }) {
    nearToday(date);
    const h = await ownHabit(db, userId, habitId);
    if (h.archivedOn && date >= h.archivedOn) throw new UserError("That habit was removed.");
    const before = await currentCheck(db, userId, habitId, date);
    await db.insert(s.checkIn).values({ habitId, userId, date, kind })
      .onConflictDoUpdate({ target: [s.checkIn.habitId, s.checkIn.date], set: { kind } });
    undo({ op: "check", habitId, date, kind: before });
  },

  async undoCheckIn({ db, userId, undo }, { habitId, date }) {
    nearToday(date);
    const before = await currentCheck(db, userId, habitId, date);
    await db.delete(s.checkIn).where(and(eq(s.checkIn.habitId, habitId), eq(s.checkIn.userId, userId), eq(s.checkIn.date, date)));
    if (before) undo({ op: "check", habitId, date, kind: before });
  },

  async setFloorDay({ db, userId, undo }, { date, on }) {
    nearToday(date);
    if (on) await db.insert(s.floorDay).values({ userId, date }).onConflictDoNothing();
    else await db.delete(s.floorDay).where(and(eq(s.floorDay.userId, userId), eq(s.floorDay.date, date)));
    undo({ op: "floor", date, on: !on });
  },

  async logFocus({ db, userId, undo }, { habitId, date, minutes }) {
    nearToday(date);
    await ownHabit(db, userId, habitId);
    const [row] = await db.insert(s.focusSession).values({ userId, habitId, date, minutes }).returning({ id: s.focusSession.id });
    undo({ op: "del", table: "focusSession", ids: [row.id] });
    return row.id;
  },

  async saveQuota({ db, userId, undo }, { app, hours, today, package: pkg }) {
    nearToday(today);
    // The same app, by name or by the phone's app id.
    const [existing] = await db.select().from(s.quota)
      .where(and(eq(s.quota.userId, userId), pkg ? or(sql`lower(${s.quota.app}) = lower(${app})`, eq(s.quota.package, pkg)) : sql`lower(${s.quota.app}) = lower(${app})`));
    if (existing) {
      const now = minutesIn(existing, monthKey(today));
      const raise = hours * 60 > now;
      if (existing.strict && raise) {
        throw new UserError(`${existing.app}'s quota is one you came back to, so it can only go down. Keep it at ${Math.round(now / 60)}h or lower.`);
      }
      // Lowering counts at once. Raising waits for the 1st, or anyone could unlock an app by raising its quota.
      const set = {
        ...(raise
          ? { monthlyMinutes: now, raisedMinutes: hours * 60, raisedFrom: nextMonthKey(monthKey(today)) }
          : { monthlyMinutes: hours * 60, raisedMinutes: null, raisedFrom: null }),
        ...(pkg ? { package: pkg } : {}),
      };
      await db.update(s.quota).set(set).where(and(eq(s.quota.id, existing.id), eq(s.quota.userId, userId)));
      undo({ op: "upd", table: "quota", id: existing.id, set: { monthlyMinutes: existing.monthlyMinutes, raisedMinutes: existing.raisedMinutes, raisedFrom: existing.raisedFrom, package: existing.package } });
      return existing.id;
    }
    // Removed once before: this time it stays.
    const [removed] = await db.select({ id: s.quotaRemoval.id }).from(s.quotaRemoval)
      .where(and(eq(s.quotaRemoval.userId, userId), pkg ? or(sql`lower(${s.quotaRemoval.app}) = lower(${app})`, eq(s.quotaRemoval.package, pkg)) : sql`lower(${s.quotaRemoval.app}) = lower(${app})`))
      .limit(1);
    const [row] = await db.insert(s.quota)
      .values({ userId, app, package: pkg ?? null, monthlyMinutes: hours * 60, startedOn: today, strict: !!removed })
      .returning({ id: s.quota.id });
    undo({ op: "del", table: "quota", ids: [row.id] });
    return row.id;
  },

  async deleteQuota({ db, userId, undo }, { id, today }) {
    nearToday(today);
    const [q] = await db.select().from(s.quota).where(and(eq(s.quota.id, id), eq(s.quota.userId, userId)));
    if (!q) return;
    if (q.strict) throw new UserError(`You removed ${q.app}'s quota once already. This one stays: stick with what you set out to do.`, undefined, "strict");
    const borrows = await db.select().from(s.quotaBorrow).where(and(eq(s.quotaBorrow.quotaId, id), eq(s.quotaBorrow.userId, userId)));
    const usage = await db.select().from(s.quotaUsage).where(and(eq(s.quotaUsage.quotaId, id), eq(s.quotaUsage.userId, userId)));
    await db.delete(s.quota).where(and(eq(s.quota.id, id), eq(s.quota.userId, userId)));
    const [removal] = await db.insert(s.quotaRemoval)
      .values({ userId, app: q.app, package: q.package, monthlyMinutes: minutesIn(q, monthKey(today)), removedOn: today })
      .returning({ id: s.quotaRemoval.id });
    undo(
      { op: "del", table: "quotaRemoval", ids: [removal.id] },
      { op: "ins", table: "quota", rows: [q] },
      { op: "ins", table: "quotaBorrow", rows: borrows },
      { op: "ins", table: "quotaUsage", rows: usage },
    );
  },

  async borrowQuota({ db, userId, undo }, { id, today }) {
    nearToday(today);
    const [q] = await db.select().from(s.quota).where(and(eq(s.quota.id, id), eq(s.quota.userId, userId)));
    if (!q) throw new UserError("That quota doesn't exist.");
    const month = monthKey(today);
    const borrows = await db.select({ quotaId: s.quotaBorrow.quotaId, month: s.quotaBorrow.month, minutes: s.quotaBorrow.minutes })
      .from(s.quotaBorrow).where(and(eq(s.quotaBorrow.quotaId, id), eq(s.quotaBorrow.userId, userId), eq(s.quotaBorrow.month, month)));
    if (borrowedIn(borrows, id, month) + BORROW_STEP > MAX_BORROW) {
      throw new UserError(`That's the most you can borrow for ${q.app} this month. It opens again on the 1st.`, undefined, "borrow-limit");
    }
    const [row] = await db.insert(s.quotaBorrow).values({ userId, quotaId: id, month, minutes: BORROW_STEP }).returning({ id: s.quotaBorrow.id });
    undo({ op: "del", table: "quotaBorrow", ids: [row.id] });
  },

  async recordUsage({ db, userId }, { entries }) {
    // Counted, not chosen: nothing to undo. The (quota, owner) key refuses another person's quota.
    for (const e of entries) nearToday(e.date, 40);
    await db.insert(s.quotaUsage)
      .values(entries.map((e) => ({ ...e, userId })))
      .onConflictDoUpdate({ target: [s.quotaUsage.quotaId, s.quotaUsage.date], set: { minutes: sql`excluded.minutes`, updatedAt: sql`now()` } });
  },
};

/** Messages for database errors that are safe to show (unique names, a row that went away). */
export function errorMessage(err: unknown): string | null {
  const code = (err as { code?: string; cause?: { code?: string } })?.code ?? (err as { cause?: { code?: string } })?.cause?.code;
  if (code === "23505") return "That name is already taken.";
  if (code === "23503") return "That item no longer exists. Refresh and try again.";
  return null;
}

export type MutationRun = { ok: true; id?: string; steps: UndoStep[] } | Extract<MutationResult, { ok: false }>;

/** Validates, runs one write in a transaction, and returns its undo steps. Unexpected errors are thrown for the caller to log. */
export async function runMutation(db: Db, userId: string, name: MutationName, raw: unknown): Promise<MutationRun> {
  const parsed = mutations[name].safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That didn't look right. Try again." };
  const steps: UndoStep[] = [];
  try {
    const id = await db.transaction(async (tx) =>
      // The registry pairs each name with its own schema and handler.
      (handlers[name] as (c: Ctx, i: unknown) => Promise<string | void>)(
        { db: tx as unknown as Db, userId, undo: (...more) => steps.push(...more) },
        parsed.data,
      ),
    );
    return id ? { ok: true, id, steps } : { ok: true, steps };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message, fields: err.fields, code: err.code };
    const msg = errorMessage(err);
    if (msg) return { ok: false, error: msg };
    throw err;
  }
}

export async function applyUndo(db: Db, userId: string, steps: UndoStep[]) {
  await db.transaction(async (tx) => runUndo(tx as unknown as Db, userId, steps));
}

export const isMutationName = (n: string): n is MutationName => Object.prototype.hasOwnProperty.call(mutations, n);

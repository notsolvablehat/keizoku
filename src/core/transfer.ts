import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import * as s from "@/db/schema";
import type { Db } from "./db";
import { UserError } from "./mutations";

/**
 * Copies one person's data out of a database and into another: the account → the phone (import),
 * the phone → an account (upload), and backup files. Logins are never part of it.
 */

type Row = Record<string, unknown>;

export type KeizokuBackup = {
  format: "keizoku-backup";
  version: 1;
  exportedAt: string;
  /** quotaUsage arrived with app counting, and goals later; older backups have none. */
  data: { habits: Row[]; checkIns: Row[]; floorDays: Row[]; focusSessions: Row[]; quotas: Row[]; quotaBorrows: Row[]; quotaUsage?: Row[]; quotaRemovals?: Row[]; goals?: Row[] };
};

/** Drops the owner column; the importer sets its own. */
const strip = (row: Row) => {
  const rest = { ...row };
  delete rest.userId;
  return rest;
};

export async function exportData(db: Db, userId: string): Promise<KeizokuBackup> {
  const [habits, checkIns, floorDays, focusSessions, quotas, quotaBorrows, quotaUsage, quotaRemovals, goals] = await Promise.all([
    db.select().from(s.habit).where(eq(s.habit.userId, userId)),
    db.select().from(s.checkIn).where(eq(s.checkIn.userId, userId)),
    db.select().from(s.floorDay).where(eq(s.floorDay.userId, userId)),
    db.select().from(s.focusSession).where(eq(s.focusSession.userId, userId)),
    db.select().from(s.quota).where(eq(s.quota.userId, userId)),
    db.select().from(s.quotaBorrow).where(eq(s.quotaBorrow.userId, userId)),
    db.select().from(s.quotaUsage).where(eq(s.quotaUsage.userId, userId)),
    db.select().from(s.quotaRemoval).where(eq(s.quotaRemoval.userId, userId)),
    db.select().from(s.goal).where(eq(s.goal.userId, userId)),
  ]);
  // A JSON round trip turns Dates into ISO strings, so the file is plain data.
  return JSON.parse(
    JSON.stringify({
      format: "keizoku-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        habits: habits.map(strip),
        checkIns: checkIns.map(strip),
        floorDays: floorDays.map(strip),
        focusSessions: focusSessions.map(strip),
        quotas: quotas.map(strip),
        quotaBorrows: quotaBorrows.map(strip),
        quotaUsage: quotaUsage.map(strip),
        quotaRemovals: quotaRemovals.map(strip),
        goals: goals.map(strip),
      },
    }),
  ) as KeizokuBackup;
}

const rows = z.array(z.record(z.string(), z.unknown())).max(20_000);
const backupSchema = z.object({
  format: z.literal("keizoku-backup"),
  version: z.literal(1),
  exportedAt: z.string(),
  data: z.object({ habits: rows.max(500), checkIns: rows, floorDays: rows, focusSessions: rows, quotas: rows.max(100), quotaBorrows: rows, quotaUsage: rows.optional(), quotaRemovals: rows.optional(), goals: rows.max(500).optional() }),
});

/** Checks that a file or request body is a Keizoku backup. Throws UserError otherwise. */
export function parseBackup(raw: unknown): KeizokuBackup {
  const r = backupSchema.safeParse(raw);
  if (!r.success) throw new UserError("That isn't a Keizoku backup file.");
  return r.data as KeizokuBackup;
}

/** True when the person has anything of their own yet. */
export async function hasOwnData(db: Db, userId: string): Promise<boolean> {
  const checks = await Promise.all([
    // Wake up and Bedtime exist for everyone, so they alone don't count as data; ticking them does.
    db.select({ id: s.habit.id }).from(s.habit).where(and(eq(s.habit.userId, userId), isNull(s.habit.fixed))).limit(1),
    db.select({ id: s.checkIn.habitId }).from(s.checkIn).where(eq(s.checkIn.userId, userId)).limit(1),
    db.select({ id: s.quota.id }).from(s.quota).where(eq(s.quota.userId, userId)).limit(1),
  ]);
  return checks.some((r) => r.length > 0);
}

const pick = (row: Row, keys: string[]) => Object.fromEntries(keys.filter((k) => k in row).map((k) => [k, row[k]]));
const HABIT = ["id", "name", "full", "min", "days", "reminder", "focus", "position", "startedOn", "archivedOn", "fixed", "goalId", "createdAt"];
const GOAL = ["id", "name", "startedOn", "endsOn", "outcome", "closedOn", "createdAt"];
const CHECK = ["habitId", "date", "kind", "createdAt"];
const FOCUS = ["id", "habitId", "date", "minutes", "createdAt"];
const QUOTA = ["id", "app", "package", "monthlyMinutes", "startedOn", "strict", "raisedMinutes", "raisedFrom", "createdAt"];
const REMOVAL = ["id", "app", "package", "monthlyMinutes", "removedOn", "createdAt"];
const USAGE = ["quotaId", "date", "minutes", "updatedAt"];
const BORROW = ["id", "quotaId", "month", "minutes", "createdAt"];

/**
 * Writes a backup into `userId`'s data, in one transaction. Every id gets a fresh UUID (links between
 * rows are kept), so the same data can live in two databases, or two accounts, without clashing.
 * Only known columns are copied, and the database's own checks still apply to every row.
 * Existing data is refused unless `replace` is set; then everything of the person's is replaced.
 */
export async function importData(db: Db, userId: string, backup: KeizokuBackup, opts: { replace?: boolean } = {}) {
  const d = backup.data;
  const ids = new Map<string, string>();
  const remap = (v: unknown) => {
    if (typeof v !== "string") return v;
    let n = ids.get(v);
    if (!n) ids.set(v, (n = crypto.randomUUID()));
    return n;
  };
  const prep = (r: Row, keys: string[], links: string[]) => {
    const out = pick(r, keys);
    for (const k of ["createdAt", "updatedAt"]) if (typeof out[k] === "string") out[k] = new Date(out[k] as string);
    for (const k of links) if (out[k] != null) out[k] = remap(out[k]);
    return { ...out, userId };
  };

  await db.transaction(async (txn) => {
    const tx = txn as unknown as Db;
    if (!opts.replace && (await hasOwnData(tx, userId))) {
      throw new UserError("This account already has data. Choose to replace it, or use an empty account.");
    }
    // Habits and quotas cascade to their check-ins, focus sessions and borrows.
    await tx.delete(s.habit).where(eq(s.habit.userId, userId));
    await tx.delete(s.goal).where(eq(s.goal.userId, userId)); // after the habits that point at it
    await tx.delete(s.quota).where(eq(s.quota.userId, userId));
    await tx.delete(s.floorDay).where(eq(s.floorDay.userId, userId));
    await tx.delete(s.quotaRemoval).where(eq(s.quotaRemoval.userId, userId));

    const insert = async (table: Parameters<Db["insert"]>[0], list: Row[]) => {
      // Batches keep each statement well under Postgres's parameter limit.
      for (let i = 0; i < list.length; i += 500) await tx.insert(table).values(list.slice(i, i + 500) as never).onConflictDoNothing();
    };
    const goalIds = new Set((d.goals ?? []).map((g) => g.id));
    await insert(s.goal, (d.goals ?? []).map((r) => prep(r, GOAL, ["id"])));
    // A habit whose goal isn't in the file keeps going without one.
    await insert(s.habit, d.habits.map((r) => prep({ ...r, goalId: goalIds.has(r.goalId) ? r.goalId : null }, HABIT, ["id", "goalId"])));
    await insert(s.checkIn, d.checkIns.map((r) => prep(r, CHECK, ["habitId"])));
    await insert(s.floorDay, d.floorDays.map((r) => prep(r, ["date"], [])));
    await insert(s.focusSession, d.focusSessions.map((r) => prep(r, FOCUS, ["id", "habitId"])));
    await insert(s.quota, d.quotas.map((r) => prep(r, QUOTA, ["id"])));
    await insert(s.quotaBorrow, d.quotaBorrows.map((r) => prep(r, BORROW, ["id", "quotaId"])));
    await insert(s.quotaUsage, (d.quotaUsage ?? []).map((r) => prep(r, USAGE, ["quotaId"])));
    await insert(s.quotaRemoval, (d.quotaRemovals ?? []).map((r) => prep(r, REMOVAL, ["id"])));
  });
}

/** Counts shown before and after a copy, so the person can see everything arrived. */
export function backupSummary(b: KeizokuBackup) {
  return {
    habits: b.data.habits.filter((h) => h.archivedOn == null && !h.fixed).length,
    checkIns: b.data.checkIns.length,
    focusSessions: b.data.focusSessions.length,
    quotas: b.data.quotas.length,
  };
}

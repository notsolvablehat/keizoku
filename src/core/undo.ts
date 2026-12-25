import { and, eq, inArray } from "drizzle-orm";
import * as s from "@/db/schema";
import type { Db } from "./db";

/**
 * How to reverse a write: delete what it created, put back old values, or re-insert what it removed.
 * Every mutation records its steps; the server signs them into a short-lived token (src/server/undo.ts),
 * the phone keeps them in memory for the same window.
 */

type Row = Record<string, unknown>;
const BY_ID = { goal: s.goal, habit: s.habit, focusSession: s.focusSession, quota: s.quota, quotaRemoval: s.quotaRemoval, quotaBorrow: s.quotaBorrow } as const;
const INSERTABLE = { ...BY_ID, quotaBorrow: s.quotaBorrow, checkIn: s.checkIn, quotaUsage: s.quotaUsage } as const;

export type UndoStep =
  | { op: "del"; table: keyof typeof BY_ID; ids: string[] }
  | { op: "ins"; table: keyof typeof INSERTABLE; rows: Row[] }
  | { op: "upd"; table: "habit" | "quota" | "goal"; id: string; set: Row }
  /** Put a day's check-in back as it was: a kind, or none. */
  | { op: "check"; habitId: string; date: string; kind: "full" | "min" | "missed" | null }
  | { op: "floor"; date: string; on: boolean };

/** JSON turned timestamps into strings; Drizzle wants Dates back for timestamp columns. */
function revive(row: Row): Row {
  const out: Row = { ...row };
  for (const k of ["createdAt", "updatedAt"]) if (typeof out[k] === "string") out[k] = new Date(out[k] as string);
  return out;
}

/** Runs the steps in order inside the caller's transaction. Every statement is scoped to the user. */
export async function runUndo(tx: Db, userId: string, steps: UndoStep[]) {
  for (const step of steps) {
    switch (step.op) {
      case "del": {
        const t = BY_ID[step.table];
        if (step.ids.length) await tx.delete(t).where(and(inArray(t.id, step.ids), eq(t.userId, userId)));
        break;
      }
      case "ins":
        if (step.rows.length) {
          await tx.insert(INSERTABLE[step.table]).values(step.rows.map((r) => ({ ...revive(r), userId })) as never).onConflictDoNothing();
        }
        break;
      case "upd": {
        const t = BY_ID[step.table];
        await tx.update(t).set(revive(step.set) as never).where(and(eq(t.id, step.id), eq(t.userId, userId)));
        break;
      }
      case "check": {
        const where = and(eq(s.checkIn.habitId, step.habitId), eq(s.checkIn.userId, userId), eq(s.checkIn.date, step.date));
        if (step.kind === null) await tx.delete(s.checkIn).where(where);
        else {
          await tx.insert(s.checkIn).values({ habitId: step.habitId, userId, date: step.date, kind: step.kind })
            .onConflictDoUpdate({ target: [s.checkIn.habitId, s.checkIn.date], set: { kind: step.kind } });
        }
        break;
      }
      case "floor":
        if (step.on) await tx.insert(s.floorDay).values({ userId, date: step.date }).onConflictDoNothing();
        else await tx.delete(s.floorDay).where(and(eq(s.floorDay.userId, userId), eq(s.floorDay.date, step.date)));
        break;
    }
  }
}

import "server-only";
import { z } from "zod";
import { applyUndo, errorMessage, runMutation, type MutationResult } from "@/core/mutations";
import { db } from "@/db";
import type { MutationName } from "@/lib/validate";
import { logError } from "./log";
import { makeUndoToken, readUndoToken, UndoRejected } from "./undo";

const FAILED = "Something went wrong. Please try again.";

/** Runs one write for a signed-in user: undo steps become a signed token, and no stack trace or SQL reaches the client. */
export async function serveMutation(name: MutationName, userId: string, raw: unknown): Promise<MutationResult> {
  try {
    const r = await runMutation(db, userId, name, raw);
    if (!r.ok) return r;
    const out: MutationResult = { ok: true, ...(r.id ? { id: r.id } : {}) };
    return r.steps.length ? { ...out, undo: makeUndoToken(userId, r.steps) } : out;
  } catch (err) {
    logError(`Mutation ${name}`, err);
    return { ok: false, error: FAILED };
  }
}

const undoInput = z.object({ token: z.string().min(1).max(500_000) });

/** Reverses a write with the token it returned, within the undo window. */
export async function serveUndo(userId: string, raw: unknown): Promise<MutationResult> {
  try {
    const parsed = undoInput.safeParse(raw);
    if (!parsed.success) return { ok: false, error: "That can't be undone." };
    await applyUndo(db, userId, readUndoToken(parsed.data.token, userId));
    return { ok: true };
  } catch (err) {
    if (err instanceof UndoRejected) return { ok: false, error: err.message };
    const msg = errorMessage(err);
    if (msg) return { ok: false, error: msg };
    logError("Undo", err);
    return { ok: false, error: FAILED };
  }
}

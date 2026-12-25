import { LOCAL_USER_ID } from "@/core/db";
import { applyUndo, runMutation, type MutationResult } from "@/core/mutations";
import { loadState } from "@/core/state";
import { readTwice, SLOW } from "@/lib/timed-fetch";
import type { UndoStep } from "@/core/undo";
import type { AppState } from "@/lib/types";
import type { MutationName } from "@/lib/validate";
import { localDb } from "../db/local";
import { tapFailed, tapSaved, tapUndone } from "../haptics";
import { appState, LOCAL_USER } from "../state";
import { api, apiJSON, OFFLINE, UNREACHABLE } from "./remote";
import { readSnapshot, writeSnapshot } from "./snapshot";

/**
 * The app's version of `@/data/source`: the same reads and writes the website makes, answered by the
 * phone's own database in phone mode, or by the Keizoku API (bearer token) when using an account.
 */

const FAILED = "Something went wrong. Please try again.";
const EXPIRED = "Your session expired. Sign in again.";
const isLocal = () => appState().mode === "local";

/** Values from the database go through JSON on the website; do the same here so the shapes match exactly. */
const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** A server or a saved copy from before goals has none of these. */
const withGoals = (s: AppState): AppState => (s.goals ? s : { ...s, goals: [], habits: s.habits.map((h) => ({ ...h, goalId: h.goalId ?? null })) });

/** What Today showed last time, drawn instantly on launch while the real answer loads. */
export const cachedState = (today: string) => {
  const s = readSnapshot(today);
  return s && withGoals(s);
};

export async function fetchState(today: string, signal?: AbortSignal): Promise<AppState> {
  const state = withGoals(await loadFresh(today, signal));
  writeSnapshot(state);
  return state;
}

async function loadFresh(today: string, signal?: AbortSignal): Promise<AppState> {
  if (!isLocal()) return readTwice((ms) => apiJSON<AppState>(`/api/state?today=${encodeURIComponent(today)}`, { signal }, ms));
  return plain(await loadState(await localDb(), { id: LOCAL_USER_ID, ...LOCAL_USER }, today));
}

/** Undo window, as on the server: the toast offers Undo for 5 s, plus slack for a late tap. */
const UNDO_MS = 5_000 + 10_000;
const pendingUndo = new Map<string, { steps: UndoStep[]; until: number }>();

async function runLocal(name: MutationName, input: unknown): Promise<MutationResult> {
  try {
    const r = await runMutation(await localDb(), LOCAL_USER_ID, name, input);
    if (!r.ok) return r;
    const out: MutationResult = { ok: true, ...(r.id ? { id: r.id } : {}) };
    if (!r.steps.length) return out;
    const token = crypto.randomUUID();
    const now = Date.now();
    for (const [k, v] of pendingUndo) if (now > v.until) pendingUndo.delete(k);
    pendingUndo.set(token, { steps: r.steps, until: now + UNDO_MS });
    return { ...out, undo: token };
  } catch (err) {
    console.error(`Mutation ${name} failed`, err);
    return { ok: false, error: FAILED };
  }
}

async function undoLocal(input: unknown): Promise<MutationResult> {
  const token = (input as { token?: string } | null)?.token ?? "";
  const entry = pendingUndo.get(token);
  pendingUndo.delete(token);
  if (!entry) return { ok: false, error: "That can't be undone." };
  if (Date.now() > entry.until) return { ok: false, error: "Too late to undo. That change is saved." };
  try {
    await applyUndo(await localDb(), LOCAL_USER_ID, entry.steps);
    return { ok: true };
  } catch (err) {
    console.error("Undo failed", err);
    return { ok: false, error: FAILED };
  }
}

async function runRemote(name: string, input: unknown): Promise<MutationResult> {
  try {
    const res = await api(`/api/m/${name}`, { method: "POST", body: JSON.stringify(input ?? null) });
    if (res.status === 401) return { ok: false, error: EXPIRED };
    return ((await res.json().catch((e: Error) => {
      if (e?.message === SLOW) throw e;
      return null;
    })) as MutationResult | null) ?? { ok: false, error: FAILED };
  } catch (err) {
    const message = (err as Error)?.message;
    return { ok: false, error: message === OFFLINE || message === UNREACHABLE || message === SLOW ? message : FAILED };
  }
}

export async function sendMutation(name: MutationName | "undo", input: unknown): Promise<MutationResult> {
  const r = isLocal() ? (name === "undo" ? await undoLocal(input) : await runLocal(name, input)) : await runRemote(name, input);
  // A small vibration to feel each save. (Reminders and the widget re-plan from the refreshed data.)
  // Usage counting saves in the background, so it stays silent.
  if (name === "recordUsage") return r;
  if (!r.ok) tapFailed();
  else if (name === "undo") tapUndone();
  else tapSaved();
  return r;
}

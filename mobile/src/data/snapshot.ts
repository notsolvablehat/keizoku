import type { AppState } from "@/lib/types";
import { appState } from "../state";

/**
 * The last Today the app showed, kept on the phone so the next launch can draw it at once while the
 * phone's database (or the server) is still waking up. It's only used for the same person and the same
 * day, and it's replaced by the real answer a moment later.
 */

const KEY = "keizoku.snapshot";

/** Whose data a snapshot is: phone mode, or the signed-in account. */
const owner = () => {
  const { mode, user } = appState();
  return mode === "local" ? "local" : mode === "remote" && user ? `remote:${user.email}` : null;
};

export function readSnapshot(today: string): AppState | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return undefined;
    const s = JSON.parse(raw) as { owner: string; state: AppState };
    return s.owner === owner() && s.state.today === today ? s.state : undefined;
  } catch {
    return undefined;
  }
}

export function writeSnapshot(state: AppState) {
  const who = owner();
  if (!who) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ owner: who, state }));
  } catch {
    // Storage full or blocked: the app still works, it just waits for the database next launch.
  }
}

export function clearSnapshot() {
  localStorage.removeItem(KEY);
}

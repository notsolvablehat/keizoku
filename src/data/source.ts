import type { MutationResult } from "@/core/mutations";
import type { AppState } from "@/lib/types";
import { readTwice } from "@/lib/timed-fetch";
import type { MutationName } from "@/lib/validate";
import { api, HttpError, onSignedOut } from "@/data/transport";

/**
 * Where the screens' data comes from. The website asks its own API with the session cookie. The Android
 * app swaps this module (mobile/vite.config.mts) for one that answers from the phone's own database in
 * phone mode, or from the Keizoku API with a bearer token when signed in.
 */

/** The website always asks the server; only the app keeps a copy for a fast start. */
export const cachedState: (today: string) => AppState | undefined = () => undefined;

export async function fetchState(today: string, signal?: AbortSignal): Promise<AppState> {
  const res = await readTwice((ms) => api(`/api/state?today=${today}`, { signal }, ms));
  if (res.status === 401) {
    onSignedOut();
    throw new HttpError(401);
  }
  if (!res.ok) throw new HttpError(res.status);
  return res.json();
}

/** One write; `undo` is the pseudo-action that reverses an earlier write with its token. */
export async function sendMutation(name: MutationName | "undo", input: unknown): Promise<MutationResult> {
  const res = await api(`/api/m/${name}`, { method: "POST", body: JSON.stringify(input ?? null) });
  if (res.status === 401) {
    onSignedOut();
    return { ok: false, error: "You were signed out." };
  }
  const json = (await res.json().catch(() => null)) as MutationResult | null;
  return json ?? { ok: false, error: `Something went wrong (${res.status}).` };
}

import { REQUEST_MS, SLOW, timedFetch } from "@/lib/timed-fetch";
import { appState, SERVER_URL, update } from "../state";

/** Calls to the Keizoku API when the app uses an account, with the bearer token from signing in. */

export const OFFLINE = "Can't reach Keizoku. Check your internet connection and try again.";
/** The phone is online but Keizoku's servers didn't answer. */
export const UNREACHABLE = "Couldn't connect to Keizoku's servers. Try again in a moment.";

export class HttpError extends Error {
  constructor(public status: number) {
    super(status === 401 ? "Signed out" : `Request failed (${status})`);
  }
}

const networkError = () => new Error(navigator.onLine === false ? OFFLINE : UNREACHABLE);

export async function api(path: string, init: RequestInit = {}, ms = REQUEST_MS): Promise<Response> {
  const { token } = appState();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await timedFetch(`${SERVER_URL}${path}`, { ...init, headers, cache: "no-store" }, ms);
  } catch (err) {
    if ((err as Error)?.name === "AbortError" || (err as Error)?.message === SLOW) throw err;
    throw networkError();
  }
  // The server no longer knows this token (expired, signed out elsewhere, account deleted): forget it,
  // so the app goes back to the start instead of bouncing between screens.
  if (res.status === 401 && token && !path.startsWith("/api/auth/") && appState().token === token) {
    await update({ token: null, user: null });
    const { clearPhoneExtras } = await import("../phone-extras");
    if (appState().mode === "remote") await clearPhoneExtras();
  }
  return res;
}

export async function apiJSON<T>(path: string, init?: RequestInit, ms?: number): Promise<T> {
  const res = await api(path, init, ms);
  if (!res.ok) throw new HttpError(res.status);
  return res.json() as Promise<T>;
}

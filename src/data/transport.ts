import { REQUEST_MS, SLOW, timedFetch } from "@/lib/timed-fetch";

/**
 * How the screens reach the server. The website calls its own API with the session cookie; the Android
 * app swaps this module (mobile/vite.config.mts) for one that calls the server with a bearer token.
 */

export const OFFLINE = "Can't reach Keizoku. Check your connection and try again.";

export class HttpError extends Error {
  constructor(public status: number) {
    super(status === 401 ? "Signed out" : `Request failed (${status})`);
  }
}

export async function api(path: string, init: RequestInit = {}, ms = REQUEST_MS): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  try {
    return await timedFetch(path, { ...init, headers, credentials: "same-origin", cache: "no-store" }, ms);
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    if ((err as Error)?.message === SLOW) throw err;
    throw new Error(OFFLINE);
  }
}

/** Where to send someone whose session is gone. A full page load, so no cached data survives. */
export function onSignedOut() {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/sign-in?ended=1");
}

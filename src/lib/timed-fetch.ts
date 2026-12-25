/**
 * fetch that gives up. A request whose reply never arrives would otherwise leave a button spinning for
 * minutes. The limit covers reading the body too. Shared by the website and the app.
 */

/** The server may have finished the work even though its answer didn't get here, so the wording says so. */
export const SLOW = "This took too long. If you were saving something, check whether it saved before trying again.";

export const REQUEST_MS = 20_000;
/** Whole backups going up or down. */
export const BIG_REQUEST_MS = 120_000;

export function timedFetch(url: string, init: RequestInit = {}, ms = REQUEST_MS): Promise<Response> {
  const stop = new AbortController();
  // Firing after the reply has been read does nothing.
  setTimeout(() => stop.abort(new Error(SLOW)), ms);
  const outer = init.signal;
  if (outer?.aborted) stop.abort(outer.reason);
  else outer?.addEventListener("abort", () => stop.abort(outer.reason), { once: true });
  return fetch(url, { ...init, signal: stop.signal });
}

/** Reads only, never writes: one stuck for a few seconds is dropped and asked again, as a short network drop leaves it hanging. */
export async function readTwice<T>(read: (ms: number) => Promise<T>, first = 5_000): Promise<T> {
  try {
    return await read(first);
  } catch (err) {
    if ((err as Error)?.message !== SLOW) throw err;
    return read(REQUEST_MS);
  }
}

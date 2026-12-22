import "server-only";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { SITE_URL } from "@/lib/site";

/** The one place that turns a request into a user. Works with the website's cookie and the app's bearer token. */
export async function getSessionUser(h?: Headers) {
  const session = await auth.api.getSession({ headers: h ?? (await headers()) });
  return session ? { id: session.user.id, name: session.user.name, email: session.user.email } : null;
}

export const hasBearer = (h: Headers) => /^Bearer\s/i.test(h.get("authorization") ?? "");

/**
 * Writes made with the session cookie must come from Keizoku's own pages. The cookie is SameSite=Lax
 * already; this also refuses a cross-site form or fetch that somehow carries it. The app uses a bearer
 * token, which no other site can attach, so it needs no check.
 */
export function sameOriginWrite(h: Headers): boolean {
  if (hasBearer(h)) return true;
  if (h.get("sec-fetch-site") === "same-origin") return true;
  const origin = h.get("origin");
  if (!origin) return false;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  try {
    const o = new URL(origin);
    return o.host === host || o.origin === new URL(SITE_URL).origin;
  } catch {
    return false;
  }
}

export const NO_STORE = { "Cache-Control": "private, no-store" } as const;

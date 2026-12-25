import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { APP_HOME } from "@/lib/site";

/**
 * Optimistic checks only (every read and write checks the session on the server):
 * `/` sends anyone with a session cookie straight to the app; app pages send visitors without one to sign-in.
 */
export function proxy(request: NextRequest) {
  const signedIn = Boolean(getSessionCookie(request));
  const path = request.nextUrl.pathname;
  // The server found the session ended (a password reset elsewhere, a deleted account) though the cookie is still
  // here. Show sign-in, or the two pages would send each other back and forth forever, and clear the dead cookie so
  // `/` shows the landing page again. A link on another site can't use this to sign anyone out.
  if (path === "/sign-in" && request.nextUrl.searchParams.has("ended")) {
    const res = NextResponse.next();
    if (request.headers.get("sec-fetch-site") !== "cross-site") {
      for (const { name } of request.cookies.getAll()) {
        if (/^(__Secure-)?better-auth\.session_/.test(name)) {
          res.cookies.set(name, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax", secure: name.startsWith("__Secure-") });
        }
      }
    }
    return res;
  }
  if (path === "/" || path === "/sign-in" || path === "/sign-up") {
    return signedIn ? NextResponse.redirect(new URL(APP_HOME, request.url)) : NextResponse.next();
  }
  if (!signedIn) return NextResponse.redirect(new URL("/sign-in", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/sign-in", "/sign-up", "/today", "/week", "/history", "/habits/:path*", "/quotas/:path*", "/goals/:path*", "/focus", "/messages"],
};

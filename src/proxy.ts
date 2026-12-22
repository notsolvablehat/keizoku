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
  if (path === "/" || path === "/sign-in" || path === "/sign-up") {
    return signedIn ? NextResponse.redirect(new URL(APP_HOME, request.url)) : NextResponse.next();
  }
  if (!signedIn) return NextResponse.redirect(new URL("/sign-in", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/sign-in", "/sign-up", "/today", "/week", "/history", "/habits/:path*", "/quotas/:path*", "/focus", "/messages"],
};

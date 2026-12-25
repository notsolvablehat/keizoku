import { NextResponse, type NextRequest } from "next/server";
import { loadState } from "@/core/state";
import { db } from "@/db";
import { isValidISODate, todayISO } from "@/lib/dates";
import { allow, tooMany } from "@/server/limit";
import { logError } from "@/server/log";
import { getSessionUser, NO_STORE } from "@/server/session";

/** GET /api/state?today=YYYY-MM-DD → AppState. `today` is the device's date (its own time zone). */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req.headers);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  if (!(await allow("read", user.id))) return tooMany();
  const asked = req.nextUrl.searchParams.get("today") ?? "";
  const today = isValidISODate(asked) ? asked : todayISO("UTC");
  try {
    return NextResponse.json(await loadState(db, user, today), { headers: NO_STORE });
  } catch (err) {
    logError("GET /api/state", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500, headers: NO_STORE });
  }
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

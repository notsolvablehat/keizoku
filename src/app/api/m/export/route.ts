import { NextResponse, type NextRequest } from "next/server";
import { exportData } from "@/core/transfer";
import { db } from "@/db";
import { allow, tooMany } from "@/server/limit";
import { logError } from "@/server/log";
import { getSessionUser, hasBearer, NO_STORE } from "@/server/session";

/** All of the signed-in person's data as a Keizoku backup (no login details). The app uses it to copy an account onto the phone. */
export async function GET(req: NextRequest) {
  if (!hasBearer(req.headers)) return NextResponse.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  const user = await getSessionUser(req.headers);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  if (!(await allow("export", user.id))) return tooMany();
  try {
    return NextResponse.json(await exportData(db, user.id), { headers: NO_STORE });
  } catch (err) {
    logError("GET /api/m/export", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500, headers: NO_STORE });
  }
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

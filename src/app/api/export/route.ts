import { NextResponse, type NextRequest } from "next/server";
import { exportData } from "@/core/transfer";
import { db } from "@/db";
import { todayISO } from "@/lib/dates";
import { allow, tooMany } from "@/server/limit";
import { logError } from "@/server/log";
import { getSessionUser, NO_STORE } from "@/server/session";

/** "Download my data" on the website: the signed-in person's backup as a JSON file, in the format the app can restore. */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req.headers);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401, headers: NO_STORE });
  if (!(await allow("export", user.id))) return tooMany();
  try {
    const backup = await exportData(db, user.id);
    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        ...NO_STORE,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="keizoku-backup-${todayISO()}.json"`,
      },
    });
  } catch (err) {
    logError("GET /api/export", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500, headers: NO_STORE });
  }
}

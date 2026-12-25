import { NextResponse, type NextRequest } from "next/server";
import { UserError } from "@/core/mutations";
import { importData, parseBackup } from "@/core/transfer";
import { db } from "@/db";
import { readJson } from "@/server/body";
import { allow, tooMany } from "@/server/limit";
import { logError } from "@/server/log";
import { getSessionUser, hasBearer, NO_STORE } from "@/server/session";

/** Largest upload accepted, about 25 MB of JSON. */
const MAX_BYTES = 25 * 1024 * 1024;

/**
 * Uploads the phone's data into the signed-in account: POST { backup, replace }. Refused when the account
 * already has data, unless `replace` is true. Only the app calls this, with its bearer token: a session
 * cookie alone isn't enough, so no other page can ride a signed-in browser into replacing everything.
 */
export async function POST(req: NextRequest) {
  if (!hasBearer(req.headers)) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401, headers: NO_STORE });
  const user = await getSessionUser(req.headers);
  if (!user) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401, headers: NO_STORE });
  if (!(await allow("import", user.id))) return tooMany();
  const read = await readJson(req, MAX_BYTES);
  if (!read.ok) {
    return NextResponse.json({ ok: false, error: "That backup is too large." }, { status: 413, headers: NO_STORE });
  }
  try {
    const body = read.body as { backup?: unknown; replace?: unknown } | null;
    await importData(db, user.id, parseBackup(body?.backup), { replace: body?.replace === true });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof UserError) return NextResponse.json({ ok: false, error: err.message }, { status: 400, headers: NO_STORE });
    logError("POST /api/m/import", err);
    return NextResponse.json({ ok: false, error: "Something went wrong" }, { status: 500, headers: NO_STORE });
  }
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

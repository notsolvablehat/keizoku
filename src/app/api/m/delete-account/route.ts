import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/db";
import { getSessionUser, hasBearer, NO_STORE } from "@/server/session";

/**
 * Deletes the signed-in account and everything in it (every table cascades from `user`). The app offers
 * this right after copying an account onto the phone, when the data is safe there; the body must say
 * { confirm: "delete" }. Anywhere else, deleting needs the password (better-auth's delete-user).
 * Bearer only, so no other page can ride a signed-in browser into it.
 */
export async function POST(req: NextRequest) {
  if (!hasBearer(req.headers)) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401, headers: NO_STORE });
  const user = await getSessionUser(req.headers);
  if (!user) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401, headers: NO_STORE });
  const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
  if (body?.confirm !== "delete") return NextResponse.json({ ok: false, error: "Confirm the deletion first." }, { status: 400, headers: NO_STORE });
  try {
    await db.delete(schema.user).where(eq(schema.user.id, user.id));
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    console.error("POST /api/m/delete-account failed", err);
    return NextResponse.json({ ok: false, error: "Something went wrong" }, { status: 500, headers: NO_STORE });
  }
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

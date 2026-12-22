import { NextResponse, type NextRequest } from "next/server";
import { isMutationName } from "@/core/mutations";
import { serveMutation, serveUndo } from "@/server/serve";
import { getSessionUser, NO_STORE, sameOriginWrite } from "@/server/session";

/** Largest write body accepted. Writes are small; this stops anyone posting megabytes at the server. */
const MAX_BYTES = 64 * 1024;

/**
 * POST /api/m/<action> with a JSON body: every write, from the website (session cookie, same origin only)
 * and the app (bearer token). POST /api/m/undo { token } reverses the last write within its window.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (action !== "undo" && !isMutationName(action)) {
    return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 404, headers: NO_STORE });
  }
  if (!sameOriginWrite(req.headers)) return NextResponse.json({ ok: false, error: "Not allowed" }, { status: 403, headers: NO_STORE });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: "Too large" }, { status: 413, headers: NO_STORE });
  }
  const user = await getSessionUser(req.headers);
  if (!user) return NextResponse.json({ ok: false, error: "You were signed out." }, { status: 401, headers: NO_STORE });
  const body = await req.json().catch(() => null);
  const result = action === "undo" ? await serveUndo(user.id, body) : await serveMutation(action, user.id, body);
  return NextResponse.json(result, { status: result.ok ? 200 : 422, headers: NO_STORE });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

import { and, count, eq, gt } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/db";
import { contactSchema } from "@/lib/contact";
import { readJson } from "@/server/body";
import { addressOf, allow } from "@/server/limit";
import { logError } from "@/server/log";
import { getSessionUser } from "@/server/session";

const noStore = { "Cache-Control": "private, no-store" };
const MAX_BYTES = 16 * 1024;
const PER_EMAIL_PER_HOUR = 3;
const ALL_PER_TEN_MINUTES = 200;

/**
 * The contact form, from the website and the app. Anyone may write; a signed-in sender (cookie or
 * the app's bearer token) is linked to their account. Limits: 5 messages an hour from one
 * address and 3 from one email, and a cap on everything at once so a flood can't fill the table.
 */
export async function POST(req: NextRequest) {
  const read = await readJson(req, MAX_BYTES);
  if (!read.ok) {
    return NextResponse.json({ ok: false, error: "That message is too long." }, { status: 413, headers: noStore });
  }
  const parsed = contactSchema.safeParse(read.body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ ok: false, error: first?.message ?? "Check the form and try again." }, { status: 400, headers: noStore });
  }
  const { company, ...msg } = parsed.data;
  // The hidden field was filled in: a bot. Say it worked and keep nothing.
  if (company) return NextResponse.json({ ok: true }, { headers: noStore });

  const email = msg.email.toLowerCase();
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const t = schema.contactMessage;
  const fromHere = await allow("contact", addressOf(req.headers));
  const [[mine], [all]] = await Promise.all([
    db.select({ n: count() }).from(t).where(and(eq(t.email, email), gt(t.createdAt, hourAgo))),
    db.select({ n: count() }).from(t).where(gt(t.createdAt, tenMinutesAgo)),
  ]);
  if (!fromHere || (mine?.n ?? 0) >= PER_EMAIL_PER_HOUR || (all?.n ?? 0) >= ALL_PER_TEN_MINUTES) {
    return NextResponse.json(
      { ok: false, error: "We've got your earlier messages. Please wait a little before sending another." },
      { status: 429, headers: noStore },
    );
  }

  const user = await getSessionUser(req.headers).catch(() => null);
  try {
    await db.insert(t).values({ ...msg, email, userId: user?.id ?? null });
  } catch (err) {
    logError("POST /api/contact", err);
    return NextResponse.json({ ok: false, error: "Something went wrong. Please try again." }, { status: 500, headers: noStore });
  }
  return NextResponse.json({ ok: true }, { headers: noStore });
}

/** The app's preflight (CORS headers come from next.config.ts). */
export function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

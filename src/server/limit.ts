import "server-only";
import { lt, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { logError } from "./log";
import { NO_STORE } from "./session";

/**
 * How often one person (or one address) may do something. Counted in the database, in the same table as
 * better-auth's sign-in limits, so it holds across every server instance. The API routes and sign-in use it.
 */
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
export const LIMITS = {
  write: { max: 120, ms: MINUTE },
  read: { max: 120, ms: MINUTE },
  export: { max: 20, ms: HOUR },
  import: { max: 6, ms: HOUR },
  contact: { max: 5, ms: HOUR },
  /** Per account, on top of better-auth's per-address limit: many addresses can't share the guessing. */
  signIn: { max: 50, ms: HOUR },
} as const;

/** Counts one use; false when it's over the limit. */
export async function allow(kind: keyof typeof LIMITS, who: string): Promise<boolean> {
  const { max, ms } = LIMITS[kind];
  const now = Date.now();
  const key = `keizoku:${kind}:${who}`;
  const t = schema.rateLimit;
  try {
    const fresh = sql`${t.lastRequest} <= ${now - ms}`;
    const [row] = await db
      .insert(t)
      .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now })
      .onConflictDoUpdate({
        target: t.key,
        set: { count: sql`case when ${fresh} then 1 else ${t.count} + 1 end`, lastRequest: sql`case when ${fresh} then ${now} else ${t.lastRequest} end` },
      })
      .returning({ count: t.count });
    // Now and then, clear counters nobody has touched for two days.
    if (Math.random() < 0.005) await db.delete(t).where(lt(t.lastRequest, now - 48 * HOUR));
    return row.count <= max;
  } catch (err) {
    // The limiter being down shouldn't lock everyone out.
    logError("Rate limit check", err);
    return true;
  }
}

export const tooMany = () =>
  NextResponse.json({ ok: false, error: "That's a lot at once. Wait a minute and try again." }, { status: 429, headers: NO_STORE });

/** The sender's address, as Vercel reports it (it overwrites whatever the sender claims). */
export const addressOf = (h: Headers) => (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim();

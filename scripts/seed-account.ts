/**
 * Fills ONE existing account with 30 days of believable data, to see every screen with life in it.
 * It never creates accounts or passwords: sign up first (in the app or on the website), then:
 *
 *   npx tsx scripts/seed-account.ts you@example.com             (local database)
 *   npx tsx scripts/seed-account.ts you@example.com --neon      (the live Neon database: DATABASE_URL_UNPOOLED)
 *
 * Refuses an account that already has its own habits or quotas, so it can't mix into real data.
 * Uses only tables every deployed version has (habits, check-ins, easy days, focus, quotas, borrows, usage).
 */
import { and, eq, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as s from "../src/db/schema";
import { addDays, monthKey, prevMonthKey, todayISO, type ISODate } from "../src/lib/dates";
import { isScheduledDay } from "../src/lib/habits";

process.loadEnvFile(".env.local");
const email = process.argv[2];
const neon = process.argv.includes("--neon");
if (!email || !email.includes("@")) {
  console.error("Usage: npx tsx scripts/seed-account.ts <email> [--neon]");
  process.exit(1);
}
const url = neon ? process.env.DATABASE_URL_UNPOOLED : process.env.DATABASE_URL;
if (!url) {
  console.error(neon ? "DATABASE_URL_UNPOOLED is missing from .env.local." : "DATABASE_URL is missing.");
  process.exit(1);
}

const pool = new Pool({ connectionString: url });
const db = drizzle(pool, { schema: s, casing: "snake_case" });
const today = todayISO("Asia/Kolkata");
const ago = (n: number) => addDays(today, -n);
const DAYS = 30;

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const [user] = await db.select().from(s.user).where(eq(s.user.email, email.toLowerCase()));
  if (!user) throw new Error(`No account for ${email}. Sign up first.`);
  const userId = user.id;
  const mine = (await db.select({ id: s.habit.id, fixed: s.habit.fixed }).from(s.habit).where(eq(s.habit.userId, userId))).filter((h) => !h.fixed);
  const quotas = await db.select({ id: s.quota.id }).from(s.quota).where(eq(s.quota.userId, userId));
  if (mine.length || quotas.length) throw new Error(`${email} already has its own habits or quotas. Use an empty account.`);

  const rand = rng(22);
  await db.transaction(async (tx) => {
    // Wake up and Bedtime exist from the first load; give them 30 days of history too.
    await tx.update(s.habit).set({ startedOn: ago(DAYS) }).where(and(eq(s.habit.userId, userId), isNotNull(s.habit.fixed)));
    const added = await tx.insert(s.habit).values([
      { userId, name: "Read", full: "30 minutes of a book", min: "2 pages", days: 127, reminder: "21:30", focus: true, position: 0, startedOn: ago(DAYS) },
      { userId, name: "Stretch", full: "15-minute routine", min: "1 stretch", days: 127, reminder: "07:30", focus: false, position: 1, startedOn: ago(DAYS) },
      { userId, name: "Gym", full: "45-minute workout", min: "10 push-ups", days: 0b0010101, reminder: "18:00", focus: false, position: 2, startedOn: ago(DAYS) },
      { userId, name: "Journal", full: "One page", min: "One line", days: 127, reminder: "22:15", focus: true, position: 3, startedOn: ago(DAYS - 9) },
    ]).returning();
    const habits = [...(await tx.select().from(s.habit).where(and(eq(s.habit.userId, userId), isNotNull(s.habit.fixed)))), ...added];

    const floor = new Set([ago(17), ago(6)]);
    await tx.insert(s.floorDay).values([...floor].map((date) => ({ userId, date })));

    // A good month: a 9-day streak up to yesterday, one double miss about three weeks ago, single misses since.
    const checks: (typeof s.checkIn.$inferInsert)[] = [];
    for (let n = DAYS; n >= 1; n--) {
      const date = ago(n);
      const miss = n === 21 || n === 20 || n === 14 || n === 10;
      for (const h of habits) {
        if (date < h.startedOn || !isScheduledDay(h.days, date)) continue;
        const kept = n <= 9 ? true : miss ? rand() < 0.4 : rand() < 0.93;
        if (!kept) continue;
        const kind = floor.has(date) || !h.full || rand() > 0.62 ? "min" : "full";
        checks.push({ habitId: h.id, userId, date, kind });
      }
    }
    // Today: woke up on time and stretched; the rest is still open.
    for (const h of habits) {
      if (h.fixed === "wake") checks.push({ habitId: h.id, userId, date: today, kind: "full" });
      if (h.name === "Stretch") checks.push({ habitId: h.id, userId, date: today, kind: "min" });
    }
    await tx.insert(s.checkIn).values(checks);

    const read = added.find((h) => h.name === "Read")!, journal = added.find((h) => h.name === "Journal")!;
    const focus = checks
      .filter((c) => (c.habitId === read.id || c.habitId === journal.id) && c.kind === "full" && rand() < 0.65)
      .map((c) => ({ userId, habitId: c.habitId, date: c.date as ISODate, minutes: 25 }));
    if (focus.length) await tx.insert(s.focusSession).values(focus);

    // Quotas linked to the real Android apps, with a month of counted use: Instagram nearly empty.
    const month = monthKey(today);
    const [ig, yt, x] = await tx.insert(s.quota).values([
      { userId, app: "Instagram", package: "com.instagram.android", monthlyMinutes: 10 * 60, startedOn: ago(DAYS) },
      { userId, app: "YouTube", package: "com.google.android.youtube", monthlyMinutes: 12 * 60, startedOn: ago(DAYS) },
      { userId, app: "X", package: "com.twitter.android", monthlyMinutes: 4 * 60, startedOn: ago(DAYS) },
    ]).returning();
    await tx.insert(s.quotaBorrow).values([{ userId, quotaId: ig.id, month: prevMonthKey(month), minutes: 15 }]);
    const usage: (typeof s.quotaUsage.$inferInsert)[] = [];
    for (let n = DAYS; n >= 1; n--) {
      const date = ago(n);
      usage.push({ userId, quotaId: ig.id, date, minutes: Math.round(14 + rand() * 30) });
      usage.push({ userId, quotaId: yt.id, date, minutes: Math.round(10 + rand() * 35) });
      if (rand() < 0.6) usage.push({ userId, quotaId: x.id, date, minutes: Math.round(3 + rand() * 12) });
    }
    await tx.insert(s.quotaUsage).values(usage);
    console.log(`${email}: ${added.length + 2} habits, ${checks.length} check-ins, ${focus.length} focus sessions, ${floor.size} easy days, 3 quotas, ${usage.length} days of app use.`);
  });
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

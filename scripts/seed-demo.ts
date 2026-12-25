/**
 * Demo accounts with months of believable data, so every screen has something to show.
 *
 *   npm run db:seed          (local database only; re-running replaces the demo accounts)
 *
 * demo@keizoku.test   Doing well: 5 anchors, ~4 months of history, a 12-day streak (best 21), floor days,
 *                     focus sessions, an archived habit, 4 app quotas with borrowing. Today is partly done.
 * rough@keizoku.test  A rough patch: 6 anchors (past the soft limit), missed yesterday, a recent double miss,
 *                     nothing done today, a quota squeezed by last month's borrowing.
 * new@keizoku.test    A brand-new account: no habits, no quotas (the first-run screens).
 *
 * All three use the password in DEMO_PASSWORD below.
 */
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as s from "../src/db/schema";
import { addDays, monthKey, prevMonthKey, todayISO, type ISODate } from "../src/lib/dates";
import { isScheduledDay } from "../src/lib/habits";

process.loadEnvFile(".env.local");
const url = process.env.DATABASE_URL ?? "";
// Demo data never goes anywhere but a database on this computer.
if (!/^postgres(ql)?:\/\/([^@/]*@)?(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) {
  console.error("Refusing to seed: DATABASE_URL is not a local database.");
  process.exit(1);
}

const DEMO_PASSWORD = "keizoku-demo-2026";
const EMAILS = ["demo@keizoku.test", "rough@keizoku.test", "new@keizoku.test"];

const pool = new Pool({ connectionString: url });
const db = drizzle(pool, { schema: s, casing: "snake_case" });
const today = todayISO();
const ago = (n: number) => addDays(today, -n);

/** A small seeded random generator, so every run produces the same story. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type HabitSpec = {
  name: string; full: string | null; min: string; days: number; reminder: string | null; focus: boolean;
  startedDaysAgo: number; archivedDaysAgo?: number;
};
/** How a past day went: everything kept, a miss (at least one anchor skipped), or ordinary (mostly kept). */
type DayMode = "all" | "miss" | "mostly";

async function createUser(name: string, email: string) {
  const id = randomUUID();
  await db.insert(s.user).values({ id, name, email, emailVerified: false });
  await db.insert(s.account).values({
    id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: await hashPassword(DEMO_PASSWORD),
  });
  return id;
}

async function addHabits(userId: string, specs: HabitSpec[]) {
  let position = 0;
  const rows = specs.map((h) => ({
    userId, name: h.name, full: h.full, min: h.min, days: h.days, reminder: h.reminder, focus: h.focus,
    position: h.archivedDaysAgo === undefined ? position++ : 99,
    startedOn: ago(h.startedDaysAgo),
    archivedOn: h.archivedDaysAgo === undefined ? null : ago(h.archivedDaysAgo),
  }));
  return db.insert(s.habit).values(rows).returning();
}

/** Check-ins for every past day each habit was asked for, shaped by `modeFor(daysAgo)`. */
function history(
  userId: string,
  habits: (typeof s.habit.$inferSelect)[],
  from: number,
  modeFor: (daysAgo: number) => DayMode,
  floorDays: Set<ISODate>,
  rand: () => number,
  fullShare: number,
) {
  const checks: (typeof s.checkIn.$inferInsert)[] = [];
  for (let n = from; n >= 1; n--) {
    const date = ago(n);
    const asked = habits.filter((h) => date >= h.startedOn && (!h.archivedOn || date < h.archivedOn) && isScheduledDay(h.days, date));
    if (!asked.length) continue;
    const mode = modeFor(n);
    const kept = asked.map(() => (mode === "all" ? true : mode === "miss" ? rand() < 0.45 : rand() < 0.9));
    if (mode === "miss" && kept.every(Boolean)) kept[Math.floor(rand() * kept.length)] = false;
    if (mode === "mostly" && !kept.every(Boolean) && rand() < 0.5) kept.fill(true); // ordinary days are usually fully kept
    asked.forEach((h, i) => {
      if (!kept[i]) return;
      const kind = floorDays.has(date) || !h.full || rand() > fullShare ? "min" : "full";
      checks.push({ habitId: h.id, userId, date, kind });
    });
  }
  return checks;
}

async function demo() {
  const userId = await createUser("Demo", "demo@keizoku.test");
  const rand = rng(7);
  const habits = await addHabits(userId, [
    { name: "Read", full: "30 minutes of a book", min: "2 pages", days: 127, reminder: "21:30", focus: true, startedDaysAgo: 130 },
    { name: "Stretch", full: "15-minute routine", min: "1 stretch", days: 127, reminder: "07:30", focus: false, startedDaysAgo: 130 },
    { name: "Gym", full: "45-minute workout", min: "10 push-ups", days: 0b0010101, reminder: "18:00", focus: false, startedDaysAgo: 100 },
    { name: "Call home", full: null, min: "Send a voice note", days: 0b1100000, reminder: null, focus: false, startedDaysAgo: 90 },
    { name: "Journal", full: "One page", min: "One line", days: 127, reminder: "22:15", focus: true, startedDaysAgo: 18 },
    { name: "Duolingo", full: "One lesson", min: "Open the app", days: 127, reminder: null, focus: false, startedDaysAgo: 125, archivedDaysAgo: 35 },
  ]);
  const byName = Object.fromEntries(habits.map((h) => [h.name, h]));

  // Two goals under way, one whose time was up yesterday (it asks "Did you get there?"), and one finished.
  const [run, read, write] = await db.insert(s.goal).values([
    { userId, name: "Run a 10k", startedOn: ago(46), endsOn: ago(-37) },
    { userId, name: "Read 12 books", startedOn: ago(24), endsOn: ago(-157) },
    { userId, name: "Write every day", startedOn: ago(15), endsOn: ago(1) },
    { userId, name: "Finish the SQL course", startedOn: ago(60), endsOn: ago(25), outcome: "reached", closedOn: ago(25) },
  ]).returning();
  for (const [name, goalId] of [["Stretch", run.id], ["Gym", run.id], ["Read", read.id], ["Journal", write.id]]) {
    await db.update(s.habit).set({ goalId }).where(eq(s.habit.id, byName[name].id));
  }

  const floorDays = new Set([ago(70), ago(44), ago(9)]);
  await db.insert(s.floorDay).values([...floorDays].map((date) => ({ userId, date })));

  // The story: a 21-day run in autumn, one double miss about two months ago, never two in a row since,
  // and a clean 12-day streak up to yesterday.
  const mode = (n: number): DayMode => {
    if (n <= 12) return "all";
    if (n === 13) return "miss";
    if (n === 58 || n === 57) return "miss";
    if (n >= 80 && n <= 100) return "all";
    if (n === 101) return "miss";
    if (n < 57 && n % 9 === 4) return "miss"; // the odd single miss, always followed by a kept day
    return n > 100 && rand() < 0.12 ? "miss" : "mostly";
  };
  const checks = history(userId, habits, 130, mode, floorDays, rand, 0.65);
  // Single misses after the double miss must stay single: make sure the day after a miss is fully kept.
  const keptOn = new Set(checks.map((c) => `${c.habitId}|${c.date}`));
  for (let n = 56; n >= 13; n--) {
    if (mode(n + 1) !== "miss") continue;
    const date = ago(n);
    for (const h of habits) {
      if (date < h.startedOn || (h.archivedOn && date >= h.archivedOn) || !isScheduledDay(h.days, date)) continue;
      if (!keptOn.has(`${h.id}|${date}`)) checks.push({ habitId: h.id, userId, date, kind: "min" });
    }
  }
  // Today: the morning stretch is done in full; the rest is still open (Read is next up, with its focus button).
  if (isScheduledDay(byName.Stretch.days, today)) checks.push({ habitId: byName.Stretch.id, userId, date: today, kind: "full" });
  await db.insert(s.checkIn).values(checks);

  // Focus sessions on most full-Read days and some Journal days, plus one earlier today.
  const focus: (typeof s.focusSession.$inferInsert)[] = [];
  for (const c of checks) {
    if (c.habitId === byName.Read.id && c.kind === "full" && rand() < 0.7) {
      focus.push({ userId, habitId: c.habitId, date: c.date, minutes: 25 });
      if (rand() < 0.3) focus.push({ userId, habitId: c.habitId, date: c.date, minutes: 25 });
    }
    if (c.habitId === byName.Journal.id && c.kind === "full" && rand() < 0.5) focus.push({ userId, habitId: c.habitId, date: c.date, minutes: 25 });
  }
  focus.push({ userId, habitId: byName.Read.id, date: today, minutes: 25 });
  await db.insert(s.focusSession).values(focus);

  // Quotas: two long-running, one custom app, one set up this month (its first month is pro-rated).
  const month = monthKey(today);
  const firstOfMonth = `${month}-01` as ISODate;
  const newThisMonth = ago(12) >= firstOfMonth ? ago(12) : today;
  const quotas = await db.insert(s.quota).values([
    { userId, app: "Instagram", monthlyMinutes: 14 * 60, startedOn: ago(70) },
    { userId, app: "YouTube", monthlyMinutes: 10 * 60, startedOn: ago(70) },
    { userId, app: "Threads", monthlyMinutes: 3 * 60, startedOn: ago(40) },
    { userId, app: "Reddit", monthlyMinutes: 5 * 60, startedOn: newThisMonth },
  ]).returning();
  const q = Object.fromEntries(quotas.map((r) => [r.app, r]));
  // Borrowed 35 min of Instagram last month (this month's pool loses 70), and 10 min of YouTube this month
  // (next month's pool loses 20).
  await db.insert(s.quotaBorrow).values([
    { userId, quotaId: q.Instagram.id, month: prevMonthKey(month), minutes: 20 },
    { userId, quotaId: q.Instagram.id, month: prevMonthKey(month), minutes: 15 },
    { userId, quotaId: q.YouTube.id, month, minutes: 10 },
  ]);
  return { habits: habits.length, checks: checks.length, focus: focus.length, floorDays: floorDays.size, quotas: quotas.length };
}

async function rough() {
  const userId = await createUser("Rough Patch", "rough@keizoku.test");
  const rand = rng(42);
  const habits = await addHabits(userId, [
    { name: "Meditate", full: "10 minutes", min: "3 breaths", days: 127, reminder: "07:00", focus: true, startedDaysAgo: 30 },
    { name: "Walk", full: "30-minute walk", min: "Around the block", days: 127, reminder: "18:30", focus: false, startedDaysAgo: 30 },
    { name: "Read", full: "20 pages", min: "1 page", days: 127, reminder: "22:00", focus: true, startedDaysAgo: 30 },
    { name: "Phone out of bed", full: "Phone charges in the hall", min: "Phone on the desk", days: 127, reminder: "23:00", focus: false, startedDaysAgo: 25 },
    { name: "Water", full: "8 glasses", min: "2 glasses", days: 127, reminder: null, focus: false, startedDaysAgo: 20 },
    { name: "Guitar", full: "Practice one song", min: "Play one chord", days: 0b0011111, reminder: "20:00", focus: false, startedDaysAgo: 14 },
  ]);
  // Patchy month, a double miss 5 and 4 days ago, two kept days, then yesterday missed. Nothing done today.
  const mode = (n: number): DayMode => (n === 1 || n === 4 || n === 5 ? "miss" : n === 2 || n === 3 ? "all" : rand() < 0.3 ? "miss" : "mostly");
  const checks = history(userId, habits, 30, mode, new Set(), rand, 0.4).filter((c) => !(c.date === ago(1)));
  await db.insert(s.checkIn).values(checks);
  const [insta] = await db.insert(s.quota).values({ userId, app: "Instagram", monthlyMinutes: 4 * 60, startedOn: ago(45) }).returning();
  // Borrowed the full hour last month: this month's pool is down two hours.
  await db.insert(s.quotaBorrow).values({ userId, quotaId: insta.id, month: prevMonthKey(monthKey(today)), minutes: 60 });
  return { habits: habits.length, checks: checks.length, quotas: 1 };
}

async function main() {
  await db.delete(s.user).where(inArray(s.user.email, EMAILS)); // cascades to everything they own
  const a = await demo();
  const b = await rough();
  await createUser("New Person", "new@keizoku.test");
  console.log(`Seeded demo accounts for ${today} (password: ${DEMO_PASSWORD})`);
  console.table({
    "demo@keizoku.test": { ...a, story: "12-day streak, best 21, today partly done" },
    "rough@keizoku.test": { ...b, story: "6 anchors, missed yesterday, nothing done today" },
    "new@keizoku.test": { story: "empty: first-run screens" },
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { addDays, type ISODate } from "@/lib/dates";
import { goalProgress, openGoals, timeUp } from "@/lib/goals";
import { checkOf, countsOn, indexChecks, statusOf } from "@/lib/habits";
import type { AppState, Habit } from "@/lib/types";
import { settings } from "../settings-store";

/**
 * Works out the reminders from the person's own habits and hands them to Android, all on the phone:
 *
 * - a reminder at each habit's own time, on the days it's asked for, unless it's already done;
 * - the day after a habit was missed, a nudge half an hour before its time instead ("don't miss twice").
 *   Tomorrow's nudge is planned while today is still open; doing the habit today re-plans and drops it.
 *
 * - the morning after a goal's last day, one "did you get there?", which opens that question.
 *
 * It runs whenever the data changes and when the app comes back, so the plan always matches what's done.
 * Habits without a reminder time get the nudge at 18:30, and no daily reminder.
 */

const native = Capacitor.isNativePlatform();
const DAYS_AHEAD = 7;
const NUDGE_DEFAULT = "18:30";
const GOAL_ASK = "09:00";

type Planned = { title: string; body: string; at: Date; /** What a tap opens; Today unless it says otherwise. */ route?: string };

const at = (day: ISODate, hhmm: string) => new Date(`${day}T${hhmm}:00`);
const minus30 = (day: ISODate, hhmm: string) => {
  const t = at(day, hhmm);
  const start = at(day, "00:00");
  return new Date(Math.max(start.getTime(), t.getTime() - 30 * 60_000));
};
/** Picks one of a few wordings by date and habit, so the same habit doesn't read the same every day. */
const vary = <T,>(day: ISODate, h: Habit, options: readonly T[]) => {
  let n = Number(day.slice(8, 10));
  for (const ch of h.id) n += ch.charCodeAt(0);
  return options[n % options.length];
};

export function reminderText(h: Habit, day: ISODate, floor: boolean) {
  if (floor) return { title: `${h.name}, the easy version`, body: `Today only asks for ${h.min.toLowerCase()}. That's it.` };
  const or = h.full ? `${h.full}. Or just ${h.min.toLowerCase()}, that counts too.` : `${h.min}. Small is fine.`;
  return vary(day, h, [
    { title: `Time for ${h.name}`, body: or },
    { title: `${h.name} o'clock`, body: or },
    { title: `Your ${h.name} slot is now`, body: or },
  ]);
}

export function nudgeText(h: Habit, day: ISODate) {
  const min = h.min.toLowerCase();
  return vary(day, h, [
    { title: "Yesterday slipped. Today's still yours.", body: `${h.name}: just ${min} keeps the streak alive. Don't miss twice.` },
    { title: "Don't miss twice 👀", body: `You skipped ${h.name} yesterday. ${h.min}, and it's like it never happened.` },
    { title: `${h.name} misses you`, body: `Yesterday got away. ${h.min} later and you're back on track.` },
    { title: "Plot twist: today counts double", body: `${h.name} slipped yesterday. ${h.min} today keeps the chain.` },
  ]);
}

/** Every reminder still ahead in the next week, for the current data. Pure, so it can be tested. */
export function plan(data: AppState, now: Date, opts: { reminders: boolean; nudges: boolean }): Planned[] {
  const idx = indexChecks(data.checks);
  const floors = new Set(data.floorDays);
  const out: Planned[] = [];
  const today = data.today;
  for (const h of data.habits) {
    if (h.archivedOn) continue;
    for (let d = 0; d < DAYS_AHEAD; d++) {
      const day = addDays(today, d);
      if (!countsOn(h, day)) continue;
      // Already done today: nothing to remind. Later days aren't known yet.
      // Done or marked missed today: nothing left to remind about.
      if (d === 0 && statusOf(idx, h.id, day)) continue;
      const prev = addDays(day, -1);
      // Missed yesterday: known for today; for tomorrow, "today isn't done yet", re-planned the moment it is.
      const missedPrev = (d === 0 || d === 1) && countsOn(h, prev) && !checkOf(idx, h.id, prev) && prev >= h.startedOn;
      if (opts.nudges && missedPrev) {
        const when = minus30(day, h.reminder ?? NUDGE_DEFAULT);
        if (when > now) {
          out.push({ ...nudgeText(h, day), at: when });
          continue; // the nudge replaces that day's usual reminder: one ping, not two
        }
      }
      if (opts.reminders && h.reminder) {
        const when = at(day, h.reminder);
        if (when > now) out.push({ ...reminderText(h, day, d === 0 && floors.has(day)), at: when });
      }
    }
  }
  // However far away: the app may not be opened again before then.
  if (opts.reminders) {
    for (const g of openGoals(data.goals)) {
      const when = at(addDays(g.endsOn, 1), GOAL_ASK);
      if (when <= now) continue;
      // The count is only right to quote on the last day or after; it's re-planned each time the app is used.
      const p = today >= g.endsOn ? goalProgress(g, data.habits, idx, today) : null;
      out.push({
        title: `${g.name}: did you get there?`,
        body: p?.asked ? `${timeUp(g)}. You showed up on ${p.shown} of ${p.asked} days.` : `${timeUp(g)}. Tap to answer.`,
        at: when,
        route: `/goals/end?id=${g.id}`,
      });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Settings' "Send a test notification". Outside the ids used for planned ones (1…). */
export const TEST_NOTIFICATION_ID = 77_777;
const ICON = { smallIcon: "ic_stat_keizoku", iconColor: "#C6F432" } as const;

async function cancelPending() {
  const { notifications } = await LocalNotifications.getPending();
  const ours = notifications.filter((n) => n.id !== TEST_NOTIFICATION_ID);
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
}

let running: Promise<void> | null = null;

/** Re-plans every reminder from the current data. Safe to call often; calls run one at a time. */
export function syncReminders(data: AppState | null): Promise<void> {
  const run = async () => {
    if (!native) return;
    const { notify } = settings.get();
    await cancelPending().catch(() => undefined);
    if (!data || !notify.on) return;
    const planned = plan(data, new Date(), notify);
    if (!planned.length) return;
    await LocalNotifications.schedule({
      notifications: planned.map((x, i) => ({
        id: i + 1,
        title: x.title,
        body: x.body,
        // Android shows one line until the notification is expanded; largeBody makes it expandable.
        largeBody: x.body,
        schedule: { at: x.at, allowWhileIdle: true },
        isExactNotification: false,
        ...ICON,
        extra: { route: x.route ?? "/today" },
      })),
    }).catch((err) => console.error("Scheduling reminders failed", err));
  };
  running = (running ?? Promise.resolve()).then(run, run);
  return running;
}

/** Shows a notification in a few seconds, as the real ones look. "blocked" when Android doesn't allow it. */
export async function sendTestNotification(inSeconds = 5): Promise<"sent" | "blocked" | "unsupported"> {
  if (!native) return "unsupported";
  let { display } = await LocalNotifications.checkPermissions();
  if (display !== "granted") ({ display } = await LocalNotifications.requestPermissions());
  if (display !== "granted") return "blocked";
  await LocalNotifications.cancel({ notifications: [{ id: TEST_NOTIFICATION_ID }] }).catch(() => undefined);
  await LocalNotifications.schedule({
    notifications: [
      {
        id: TEST_NOTIFICATION_ID,
        title: "This is how Keizoku reminds you",
        body: "At your habit's time, and a nudge the day after a miss.",
        largeBody: "A reminder at each habit's time, and the day after a miss, a nudge half an hour earlier. Tap one to open Today.",
        schedule: { at: new Date(Date.now() + inSeconds * 1000), allowWhileIdle: true },
        isExactNotification: false,
        ...ICON,
        extra: { route: "/today" },
      },
    ],
  });
  return "sent";
}

/** Asks Android for permission to notify. Returns whether it was granted. */
export async function askPermission(): Promise<boolean> {
  if (!native) return true;
  const { display } = await LocalNotifications.requestPermissions();
  return display === "granted";
}

/** Cancels everything planned (signing out, erasing the phone). */
export async function stopAll() {
  if (native) await cancelPending().catch(() => undefined);
}

import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Preferences } from "@capacitor/preferences";
import { monthKey } from "@/lib/dates";
import { formatMinutes, nextMonthPool, poolForMonth, usedInMonth } from "@/lib/quota";
import type { AppState, Usage } from "@/lib/types";

/**
 * App-quota counting on the phone (android UsageBridgePlugin.java). Android keeps app events for about a
 * week, so the app recounts the last 7 days each time and saves any day whose minutes changed; older
 * days were saved earlier and stay as they are.
 */

type Bridge = {
  hasAccess(): Promise<{ granted: boolean }>;
  openSettings(): Promise<void>;
  listApps(): Promise<{ apps: { package: string; name: string; icon: string; system: boolean }[] }>;
  usage(o: { packages: string[]; from: number }): Promise<{ usage: Record<string, Record<string, number>> }>;
};

export const UsageBridge = registerPlugin<Bridge>("UsageBridge");
export const onAndroid = () => Capacitor.getPlatform() === "android";

export async function hasUsageAccess(): Promise<boolean> {
  if (!onAndroid()) return false;
  return (await UsageBridge.hasAccess().catch(() => ({ granted: false }))).granted;
}

const RECOUNT_DAYS = 7;

/** Days whose counted minutes differ from what's saved, ready for the recordUsage write. */
export async function freshUsage(data: AppState): Promise<Usage[]> {
  const counted = data.quotas.filter((q) => q.package);
  if (!counted.length || !(await hasUsageAccess())) return [];
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - (RECOUNT_DAYS - 1));
  const { usage } = await UsageBridge.usage({ packages: counted.map((q) => q.package!), from: from.getTime() });

  const days: string[] = [];
  for (let d = new Date(from); d <= new Date(); d.setDate(d.getDate() + 1)) {
    days.push(new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(d));
  }
  const saved = new Map(data.usage.map((u) => [`${u.quotaId}|${u.date}`, u.minutes]));
  const out: Usage[] = [];
  for (const q of counted) {
    for (const date of days) {
      // Days before the quota existed don't count toward it.
      if (date < q.startedOn) continue;
      const minutes = Math.min(1440, usage[q.package!]?.[date] ?? 0);
      const before = saved.get(`${q.id}|${date}`);
      // Only upwards: a phone with no record of that day (a second phone, a reinstall) can't hand time back.
      if (minutes <= (before ?? 0)) continue;
      out.push({ quotaId: q.id, date, minutes });
    }
  }
  return out;
}

// ── The quota lock (android QuotaLockService.java) ──

type LockBridge = {
  setLimits(o: { limits: Limit[] }): Promise<void>;
  lockStatus(): Promise<{ enabled: boolean }>;
  openLockSettings(): Promise<void>;
  hideInRecents(o: { on: boolean }): Promise<void>;
  takeRoute(): Promise<{ route: string | null }>;
};
type Limit = { quotaId: string; package: string; app: string; poolMinutes: number; usedMinutes: number; leftMinutes: number; since: number; resetAt: number; nextLeftMinutes: number };

const LockBridge = registerPlugin<LockBridge>("UsageBridge");

export async function lockEnabled(): Promise<boolean> {
  if (!onAndroid()) return false;
  return (await LockBridge.lockStatus().catch(() => ({ enabled: false }))).enabled;
}
export const openLockSettings = () => LockBridge.openLockSettings();
export const takeLockRoute = async () => (onAndroid() ? (await LockBridge.takeRoute().catch(() => ({ route: null }))).route : null);

/** Keeps Keizoku's screen out of the recent-apps list while App lock is on. */
export async function hideInRecents(on: boolean) {
  if (onAndroid()) await LockBridge.hideInRecents({ on }).catch(() => undefined);
}

/** Unlocks every quota app and forgets the warnings: only when the quotas themselves are gone. */
export async function clearQuotaLock() {
  if (onAndroid()) await LockBridge.setLimits({ limits: [] }).catch(() => undefined);
  await Preferences.remove({ key: WARNED });
}

/**
 * Tells the lock how many minutes each counted app has left right now, and what it gets when the month
 * turns over, so it can lock the app the moment the pool runs out, even while Keizoku is closed.
 */
export async function pushLimits(data: AppState) {
  if (!onAndroid()) return;
  const month = monthKey(data.today);
  const next = new Date();
  next.setHours(0, 0, 0, 0);
  next.setMonth(next.getMonth() + 1, 1);
  const limits: Limit[] = data.quotas
    .filter((q) => q.package)
    .map((q) => ({
      quotaId: q.id,
      package: q.package!,
      app: q.app,
      poolMinutes: poolForMonth(q, data.borrows, month),
      usedMinutes: usedInMonth(data.usage, q.id, month),
      leftMinutes: Math.max(0, poolForMonth(q, data.borrows, month) - usedInMonth(data.usage, q.id, month)),
      since: Date.now(),
      resetAt: next.getTime(),
      nextLeftMinutes: nextMonthPool(q, data.borrows, month),
    }));
  await LockBridge.setLimits({ limits }).catch(() => undefined);
}

const WARNED = "keizoku.quotaWarned";

/** A heads-up at 80% used and at 10 minutes left, once each per app per month. */
export async function warnQuotas(data: AppState) {
  if (!onAndroid()) return;
  const month = monthKey(data.today);
  const { value } = await Preferences.get({ key: WARNED });
  const warned = new Set<string>(value ? (JSON.parse(value) as string[]).filter((k) => k.includes(month)) : []);
  const due: { key: string; title: string; body: string }[] = [];
  for (const q of data.quotas.filter((x) => x.package)) {
    const pool = poolForMonth(q, data.borrows, month);
    if (pool <= 0) continue;
    const used = usedInMonth(data.usage, q.id, month);
    const left = pool - used;
    if (left > 0 && left <= 10 && !warned.has(`${q.id}|${month}|10`)) {
      due.push({ key: `${q.id}|${month}|10`, title: `${left} min of ${q.app} left`, body: "Then it locks until the 1st. Make them count." });
    } else if (used >= pool * 0.8 && left > 10 && !warned.has(`${q.id}|${month}|80`)) {
      due.push({ key: `${q.id}|${month}|80`, title: `${q.app}: 80% of this month used`, body: `${formatMinutes(left)} left for the rest of the month.` });
    }
  }
  if (!due.length) return;
  const { display } = await LocalNotifications.checkPermissions();
  if (display !== "granted") return;
  await LocalNotifications.schedule({
    notifications: due.map((d, i) => ({
      id: 88000 + i,
      title: d.title,
      body: d.body,
      smallIcon: "ic_stat_keizoku",
      iconColor: "#C6F432",
      extra: { route: "/quotas" },
    })),
  });
  for (const d of due) warned.add(d.key);
  await Preferences.set({ key: WARNED, value: JSON.stringify([...warned]) });
}

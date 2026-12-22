import { Capacitor, registerPlugin } from "@capacitor/core";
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
      if (before === minutes || (before === undefined && minutes === 0)) continue;
      out.push({ quotaId: q.id, date, minutes });
    }
  }
  return out;
}

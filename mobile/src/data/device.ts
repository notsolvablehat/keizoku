import { App } from "@capacitor/app";
import { useEffect, useState } from "react";
import type { PhoneApp, UsageAccess } from "@/data/device-types";
import { hasUsageAccess, lockEnabled, onAndroid, openLockSettings, UsageBridge } from "../usage";

/** The app's version of `@/data/device`: it lists this phone's apps and knows whether it may count them. */

export type { PhoneApp, UsageAccess };

export const COUNTS_APPS = onAndroid();

/** Whether Usage access is on, rechecked when the person comes back from Android settings. */
export function useUsageAccess(): { access: UsageAccess; open: () => void } {
  const [access, setAccess] = useState<UsageAccess>(onAndroid() ? "off" : "unsupported");
  useEffect(() => {
    if (!onAndroid()) return;
    const check = () => void hasUsageAccess().then((g) => setAccess(g ? "granted" : "off"));
    check();
    const sub = App.addListener("resume", check);
    return () => void sub.then((s) => s.remove());
  }, []);
  return { access, open: () => void UsageBridge.openSettings() };
}

let cached: Promise<PhoneApp[]> | null = null;

/** The phone's launchable apps, people's own first, alphabetical. Loaded once per launch. */
export function listPhoneApps(): Promise<PhoneApp[]> {
  if (!onAndroid()) return Promise.resolve([]);
  cached ??= UsageBridge.listApps()
    .then(({ apps }) => apps.sort((a, b) => Number(a.system) - Number(b.system) || a.name.localeCompare(b.name)))
    .catch(() => {
      cached = null;
      return [];
    });
  return cached;
}

/** Whether the quota lock is on in Android's Accessibility settings, rechecked on coming back. */
export function useQuotaLock(): { enabled: boolean | null; open: () => void } {
  const [enabled, setEnabled] = useState<boolean | null>(onAndroid() ? false : null);
  useEffect(() => {
    if (!onAndroid()) return;
    const check = () => void lockEnabled().then(setEnabled);
    check();
    const sub = App.addListener("resume", check);
    return () => void sub.then((s) => s.remove());
  }, []);
  return { enabled, open: () => void openLockSettings() };
}

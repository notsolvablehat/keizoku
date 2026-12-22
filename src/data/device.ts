/**
 * What the device can do for app quotas. The website can't see other apps, so it only shows what a
 * phone has counted. The Android app swaps this module (mobile/vite.config.mts) for one that lists the
 * phone's apps and reads their usage (mobile/src/data/device.ts).
 */

import type { PhoneApp, UsageAccess } from "./device-types";

export type { PhoneApp, UsageAccess };

/** False on the website: quotas there are set by name and counted by the Android app. */
export const COUNTS_APPS = false;

export function useUsageAccess(): { access: UsageAccess; open: () => void } {
  return { access: "unsupported", open: () => undefined };
}

export async function listPhoneApps(): Promise<PhoneApp[]> {
  return [];
}

/** The quota lock lives in the Android app only. */
export function useQuotaLock(): { enabled: boolean | null; open: () => void } {
  return { enabled: null, open: () => undefined };
}

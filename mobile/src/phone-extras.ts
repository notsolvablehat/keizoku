import { clearSnapshot } from "./data/snapshot";
import { stopAll } from "./notifications/schedule";
import { updateWidget } from "./widget";

/**
 * What the app leaves outside its screens: the home-screen widget's numbers and the reminders handed to
 * Android. Leaving an account (signing out, a revoked session, deleting it) or erasing the phone clears
 * both, so someone else's habits don't keep showing. The next Today redraws them.
 */
export async function clearPhoneExtras() {
  clearSnapshot();
  await stopAll().catch(() => undefined);
  await updateWidget(null);
}

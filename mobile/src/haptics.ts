import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

/**
 * Small vibrations that make taps feel solid. Paisa used the lightest impact, which many phones barely
 * play; these are a step firmer. Android also needs "Touch feedback" on in Sound & vibration settings.
 * Nothing happens in a desktop browser.
 */

const native = Capacitor.isNativePlatform();
const safe = (p: Promise<unknown>) => void p.catch(() => undefined);

/** A save went through (check-in, edit). */
export const tapSaved = () => native && safe(Haptics.impact({ style: ImpactStyle.Medium }));
/** Everything for today is done. */
export const tapCelebrate = () => native && safe(Haptics.notification({ type: NotificationType.Success }));
/** Something was undone. */
export const tapUndone = () => native && safe(Haptics.impact({ style: ImpactStyle.Light }));
/** A save failed. */
export const tapFailed = () => native && safe(Haptics.notification({ type: NotificationType.Warning }));
/** A detent while pulling to refresh, or a wheel tick. */
export const tapTick = () => native && safe(Haptics.selectionChanged());

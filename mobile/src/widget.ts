import { Capacitor, registerPlugin } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

/**
 * The home-screen widget (android TodayWidget.java): today's habits done out of those asked for, and the
 * streak. updateWidget saves the numbers where the widget reads them and asks it to redraw; null clears it
 * (signed out, no habits), which shows the sprout and "Open Keizoku". Does nothing off Android; never throws.
 */

export type WidgetData = { done: number; total: number; streak: number; floor: boolean };

/** Redraws the home-screen widget (android WidgetBridgePlugin.java). */
const WidgetBridge = registerPlugin<{ refresh: () => Promise<void> }>("WidgetBridge");

/** Where the widget reads its numbers (TodayWidget.java, "CapacitorStorage" SharedPreferences). */
export const WIDGET_KEY = "keizoku.widget";

/** The phone's date, YYYY-MM-DD: the widget hides numbers saved on an earlier day. */
const phoneDay = () =>
  new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export async function updateWidget(data: WidgetData | null): Promise<void> {
  if (Capacitor.getPlatform() !== "android") return;
  try {
    if (data) {
      const whole = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0);
      const saved = {
        day: phoneDay(),
        done: whole(data.done),
        total: whole(data.total),
        streak: whole(data.streak),
        floor: !!data.floor,
      };
      await Preferences.set({ key: WIDGET_KEY, value: JSON.stringify(saved) });
    } else {
      await Preferences.remove({ key: WIDGET_KEY });
    }
    await WidgetBridge.refresh();
  } catch {
    // The widget is a nicety: a failed save or redraw never breaks the app.
  }
}

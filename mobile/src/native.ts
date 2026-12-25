import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Keyboard } from "@capacitor/keyboard";
import { LocalNotifications } from "@capacitor/local-notifications";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import type { NavigateFunction } from "react-router";
import { onTheme, resolvedTheme } from "@/lib/theme";
import { takeLockRoute } from "./usage";
import { APP_HOME } from "@/lib/site";

let done = false;

/** Where a reminder or the quota lock may lead. Other apps can send Keizoku a made-up reminder, so nothing else opens. */
const OUTSIDE_ROUTES = /^\/(today|quotas(\?borrow=[0-9a-f-]{36})?|goals\/end\?id=[0-9a-f-]{36})$/;

/** The app's tab pages: back from one of them goes to Today, and from Today leaves the app. */
const TABS = ["/history", "/quotas", "/habits"];

/**
 * Native behaviour on Android: the back button closes an open sheet first, then walks back through the
 * app (and leaves it from Today or the intro); the status bar matches the theme; tapping a
 * reminder opens Today; the splash screen hides once the first screen is drawn. Nothing in a browser.
 */
export async function setupNative(navigate: NavigateFunction) {
  if (done || !Capacitor.isNativePlatform()) return;
  done = true;
  await CapApp.addListener("backButton", () => {
    const dialog = document.querySelector('[role="dialog"][data-state="open"], [role="dialog"]:not([data-state])');
    if (dialog) {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return;
    }
    const path = window.location.pathname;
    if (path === APP_HOME || path === "/welcome" || path === "/") void CapApp.exitApp();
    else if (path === "/first-habit") void navigate(APP_HOME, { replace: true });
    else if (TABS.includes(path)) void navigate(APP_HOME, { replace: true });
    else if (window.history.length > 1) void navigate(-1);
    else void navigate(APP_HOME, { replace: true });
  });
  // Style.Dark means light icons, for a dark page.
  const paintBar = () => {
    const light = resolvedTheme() === "light";
    void StatusBar.setStyle({ style: light ? Style.Light : Style.Dark }).catch(() => undefined);
    void StatusBar.setBackgroundColor({ color: light ? "#f6f6f2" : "#141414" }).catch(() => undefined);
  };
  paintBar();
  onTheme(paintBar);
  await LocalNotifications.addListener("localNotificationActionPerformed", ({ notification }) => {
    const route = (notification.extra as { route?: string } | undefined)?.route;
    if (route && OUTSIDE_ROUTES.test(route)) void navigate(route);
  });
  // The quota lock's "Borrow 15 min" opens the app on the borrow sheet.
  const followLock = async () => {
    const route = await takeLockRoute();
    if (route && OUTSIDE_ROUTES.test(route)) void navigate(route);
  };
  void followLock();
  await CapApp.addListener("resume", () => void followLock());
  await Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => undefined);
  await SplashScreen.hide();
}

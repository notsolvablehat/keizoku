import type { CapacitorConfig } from "@capacitor/cli";
import { KeyboardResize } from "@capacitor/keyboard";

/**
 * The Android app: Keizoku's screens bundled from mobile/dist, wrapped in a native shell.
 *
 * The bundle talks to VITE_SERVER_URL (mobile/src/token.ts). While that is a plain-http dev server
 * (default http://10.0.2.2:3000, your computer as the emulator sees it), the WebView must be allowed to
 * call http from its https://localhost page. A release build pointed at an https server turns this off.
 */
const serverUrl = process.env.VITE_SERVER_URL ?? "http://10.0.2.2:3000";
const devServer = !serverUrl.startsWith("https://");

const config: CapacitorConfig = {
  appId: "in.mohammedyaseenagha.keizoku",
  appName: "Keizoku",
  webDir: "mobile/dist",
  android: { path: "mobile/android", allowMixedContent: devServer },
  server: devServer ? { cleartext: true } : undefined,
  backgroundColor: "#141414",
  plugins: {
    SplashScreen: { launchShowDuration: 400, backgroundColor: "#141414", showSpinner: false },
    StatusBar: { style: "DARK", backgroundColor: "#141414" },
    LocalNotifications: { smallIcon: "ic_stat_keizoku", iconColor: "#C6F432" },
    Keyboard: { resize: KeyboardResize.Native },
    // Live updates of the app's screens, from Keizoku's own website (mobile/src/updates.tsx). Manual mode:
    // the app checks once a day itself. Nothing is sent to Capgo: stats and channel calls are off.
    CapacitorUpdater: { autoUpdate: false, statsUrl: "", channelUrl: "", resetWhenUpdate: true, autoDeletePrevious: true },
  },
};

export default config;

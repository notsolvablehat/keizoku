/** Public site facts shared by metadata, sitemap, robots, llms.txt, the legal pages and the landing page. */

export const SITE_NAME = "Keizoku";

/** Canonical origin. Set NEXT_PUBLIC_SITE_URL in production (e.g. https://keizoku.example.com). */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  process.env.BETTER_AUTH_URL ??
  "http://localhost:3000"
).replace(/\/$/, "");

export const TAGLINE = "Keep the chain. Even on bad days.";
export const DESCRIPTION =
  "Keizoku is a free habit tracker for people who fall off. Every habit has a full version and a tiny minimum, so bad days still count. Never miss twice, take an easy day when life happens, and give the apps that eat your evenings a monthly budget.";

/** Where signed-in people land. `/` is the public landing page. */
export const APP_HOME = "/today";

/** The Android app's WebView origin (Capacitor). */
export const APP_ORIGIN = "https://localhost";

/** Where people write about their data. Set NEXT_PUBLIC_CONTACT_EMAIL; the privacy page shows it. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";

/** Keizoku on Google Play (the Android app's id, capacitor.config.ts). */
export const PLAY_URL = "https://play.google.com/store/apps/details?id=in.mohammedyaseenagha.keizoku";

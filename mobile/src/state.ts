import { Preferences } from "@capacitor/preferences";
import { useSyncExternalStore } from "react";

/**
 * Where this phone keeps its data, and the login when it uses an account. Saved with Capacitor
 * Preferences (Android SharedPreferences; localStorage when the app runs in a desktop browser).
 *
 * - `local`: everything lives in the PGlite database on the phone; there is no login.
 * - `remote`: Keizoku's servers hold the data; `token` is the bearer token from signing in.
 *
 * `pending` says what a sign-in is for when it isn't simply using the account: copying the account
 * onto the phone (`import`) or uploading the phone's data into it (`upload`).
 */
export type Mode = "local" | "remote";
export type Pending = "import" | "upload" | null;
export type AppUser = { name: string; email: string };

type Saved = { mode: Mode | null; token: string | null; user: AppUser | null; pending: Pending };
export type AppStateStore = Saved & { ready: boolean };

const KEY = "keizoku.app";
const EMPTY: Saved = { mode: null, token: null, user: null, pending: null };

let state: AppStateStore = { ...EMPTY, ready: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export async function hydrate() {
  const { value } = await Preferences.get({ key: KEY });
  let saved = EMPTY;
  try {
    if (value) saved = { ...EMPTY, ...(JSON.parse(value) as Partial<Saved>) };
  } catch {
    // A damaged entry is treated as a fresh install.
  }
  state = { ...saved, ready: true };
  emit();
}

export async function update(patch: Partial<Saved>) {
  state = { ...state, ...patch };
  emit();
  const { mode, token, user, pending } = state;
  await Preferences.set({ key: KEY, value: JSON.stringify({ mode, token, user, pending }) });
}

/** Read outside React (data layer). */
export const appState = () => state;

export function useApp(): AppStateStore {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/** Keizoku's server. Set VITE_SERVER_URL when building (the emulator reaches this computer at 10.0.2.2). */
export const SERVER_URL = (import.meta.env.VITE_SERVER_URL ?? "http://10.0.2.2:3000").replace(/\/$/, "");

/** Shown in place of an account in phone mode. */
export const LOCAL_USER: AppUser = { name: "You", email: "Data on this phone" };

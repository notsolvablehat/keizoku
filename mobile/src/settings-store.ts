import { Preferences } from "@capacitor/preferences";
import { useSyncExternalStore } from "react";

/**
 * The app's own settings, saved on the phone (Capacitor Preferences). Nothing here goes to Keizoku's servers.
 */
export type Notify = {
  /** Asked once, when Today first has habits, whether to turn reminders on. Never asked again. */
  asked: boolean;
  /** The main switch; off until the person says yes. */
  on: boolean;
  /** A reminder at each habit's own time. */
  reminders: boolean;
  /** "Yesterday slipped" half an hour before a habit's time, the day after it was missed. */
  nudges: boolean;
};

type Saved = { notify: Notify; lock: boolean };
type Store = Saved & { loaded: boolean };

const DEFAULTS: Saved = { notify: { asked: false, on: false, reminders: true, nudges: true }, lock: false };
const KEY = "keizoku.settings";

let state: Store = { ...DEFAULTS, loaded: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function save() {
  const { notify, lock } = state;
  await Preferences.set({ key: KEY, value: JSON.stringify({ notify, lock }) });
}

export const settings = {
  get: () => state,
  async load() {
    if (state.loaded) return;
    const { value } = await Preferences.get({ key: KEY });
    let saved: Partial<Saved> = {};
    try {
      if (value) saved = JSON.parse(value) as Partial<Saved>;
    } catch {
      // A damaged entry starts over with the defaults.
    }
    state = { ...DEFAULTS, ...saved, notify: { ...DEFAULTS.notify, ...saved.notify }, loaded: true };
    emit();
  },
  async set(patch: Partial<Saved>) {
    state = { ...state, ...patch };
    emit();
    await save();
  },
  async setNotify(patch: Partial<Notify>) {
    state = { ...state, notify: { ...state.notify, ...patch } };
    emit();
    await save();
  },
};

export function useSettings(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

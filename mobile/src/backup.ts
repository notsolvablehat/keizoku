import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { LOCAL_USER_ID } from "@/core/db";
import { exportData, parseBackup, type KeizokuBackup } from "@/core/transfer";
import { todayISO } from "@/lib/dates";
import { localDb } from "./db/local";
import { BIG_REQUEST_MS } from "@/lib/timed-fetch";
import { apiJSON } from "./data/remote";
import { appState } from "./state";

/**
 * Backups and spreadsheet exports, saved as files. On the phone they go in the shared Documents
 * folder, where the Files app (and Restore) can find them. In a desktop browser they download.
 */

const native = Capacitor.isNativePlatform();

/** Where exported files end up, as the person would look for it. */
export const SAVE_FOLDER = native ? "Documents" : "Downloads";

const stamp = () => `${todayISO()}-${new Date().toTimeString().slice(0, 5).replace(":", "")}`;

/** Saves a text file and returns where it went ("Documents › name"). */
async function saveFile(name: string, text: string, type: string): Promise<string> {
  if (!native) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    a.click();
    URL.revokeObjectURL(url);
    return `${SAVE_FOLDER} › ${name}`;
  }
  // Android 10 and older ask for storage permission; newer versions need none for the app's own files.
  const perm = await Filesystem.requestPermissions().catch(() => null);
  if (perm && perm.publicStorage === "denied") {
    throw new Error("Keizoku needs permission to save files. Allow it in Settings › Apps › Keizoku › Permissions.");
  }
  await Filesystem.writeFile({ path: name, data: text, directory: Directory.Documents, encoding: Encoding.UTF8 });
  return `${SAVE_FOLDER} › ${name}`;
}

/** Everything, from the phone's database or the account, as a Keizoku backup. */
export async function currentBackup(): Promise<KeizokuBackup> {
  return appState().mode === "local" ? exportData(await localDb(), LOCAL_USER_ID) : parseBackup(await apiJSON("/api/m/export", undefined, BIG_REQUEST_MS));
}

export async function exportBackup(): Promise<string> {
  return saveFile(`keizoku-backup-${stamp()}.json`, JSON.stringify(await currentBackup()), "application/json");
}

/** One CSV cell: quoted when it needs to be, and never read as a formula by a spreadsheet. */
function cell(v: string | number): string {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Every ticked day as one table: Date, Habit, Done (Full / Minimum), plus focus minutes that day. Newest first. */
export function historyCsv(backup: KeizokuBackup): string {
  const { habits, checkIns, focusSessions } = backup.data;
  const name = new Map(habits.map((h) => [String(h.id), String(h.name ?? "")]));
  const focus = new Map<string, number>();
  for (const f of focusSessions) {
    const k = `${f.habitId}|${f.date}`;
    focus.set(k, (focus.get(k) ?? 0) + Number(f.minutes ?? 0));
  }
  const lines = checkIns
    .map((c) => ({
      date: String(c.date),
      habit: name.get(String(c.habitId)) ?? "",
      done: c.kind === "full" ? "Full" : c.kind === "min" ? "Minimum" : "Missed",
      focus: focus.get(`${c.habitId}|${c.date}`) ?? 0,
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.habit.localeCompare(b.habit));
  const rows = [["Date", "Habit", "Done", "Focus minutes"], ...lines.map((l) => [l.date, l.habit, l.done, l.focus])];
  // A byte-order mark so Excel reads non-English text as UTF-8; CRLF as RFC 4180 asks.
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export async function exportCsv(): Promise<string> {
  return saveFile(`keizoku-history-${stamp()}.csv`, historyCsv(await currentBackup()), "text/csv");
}

/** Asks the person to pick a backup file and returns its parsed JSON (checked by the caller). */
export function pickBackupFile(): Promise<unknown | null> {
  return new Promise((resolve, reject) => {
    const input = Object.assign(document.createElement("input"), { type: "file", accept: "application/json,.json" });
    // Closing the picker without choosing: settle, or the screen stays busy.
    input.oncancel = () => resolve(null);
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      try {
        resolve(JSON.parse(await file.text()));
      } catch {
        reject(new Error("That file isn't a Keizoku backup."));
      }
    };
    input.click();
  });
}

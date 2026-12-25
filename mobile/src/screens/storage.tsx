import { useQueryClient } from "@tanstack/react-query";
import { CloudDownload, CloudUpload, Download, FileSpreadsheet, History, LogOut, Trash2 } from "@/components/pixel/icons";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Alert } from "@/components/arc/alert/alert";
import { Button } from "@/components/arc/button/button";
import { LOCAL_USER_ID } from "@/core/db";
import { backupSummary, importData, parseBackup, type KeizokuBackup } from "@/core/transfer";
import { STATE_KEY } from "@/data/client";
import { exportBackup, exportCsv, pickBackupFile, SAVE_FOLDER } from "../backup";
import { localDb } from "../db/local";
import { update, useApp } from "../state";
import { askToLeave, EraseConfirm } from "./leave";
import { useResetData } from "./reset";
import { Choice, Counts, Screen } from "./ui";

/** Storage & backup: where the habits are kept, backups, and moving them between the phone and an account. */
export function StorageScreen() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const reset = useResetData();
  const { mode, user } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "info" | "warning"; text: string } | null>(null);
  const [restore, setRestore] = useState<KeizokuBackup | null>(null);
  const [erase, setErase] = useState(false);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ tone: "warning", text: (err as Error)?.message || "Something went wrong." });
    } finally {
      setBusy(null);
    }
  };

  if (erase) {
    return (
      <Screen title="Erase everything on this phone?" subtitle="For when you're done with Keizoku, or handing the phone on." onBack={() => setErase(false)}>
        <EraseConfirm
          onCancel={() => setErase(false)}
          onErased={async () => {
            await update({ mode: null, pending: null });
            reset();
            void navigate("/welcome", { replace: true });
          }}
        />
      </Screen>
    );
  }

  if (restore) {
    return (
      <Screen title="Restore this backup?" subtitle={`Made on ${new Date(restore.exportedAt).toLocaleString()}.`} onBack={() => setRestore(null)}>
        <Alert tone="warning" title="Restoring replaces everything on this phone with the backup.">This can&apos;t be undone.</Alert>
        <Counts c={backupSummary(restore)} />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button variant="ghost" onClick={() => setRestore(null)}>Cancel</Button>
          <Button
            variant="danger"
            loading={busy === "restore"}
            onClick={() =>
              void run("restore", async () => {
                await importData(await localDb(), LOCAL_USER_ID, restore, { replace: true });
                setRestore(null);
                await qc.invalidateQueries({ queryKey: STATE_KEY });
                setMessage({ tone: "info", text: "Backup restored." });
              })
            }
          >
            Replace and restore
          </Button>
        </div>
      </Screen>
    );
  }

  const local = mode === "local";
  return (
    <Screen
      title="Storage & backup"
      subtitle={local ? "Your habits are kept only on this phone." : `Your habits are in your Keizoku account${user ? ` (${user.email})` : ""}.`}
      back={-1}
    >
      <Choice icon={Download} title="Export a backup" disabled={busy != null} onClick={() => void run("export", async () => setMessage({ tone: "info", text: `Backup saved to ${await exportBackup()}` }))}>
        A file with all your habits, saved to {SAVE_FOLDER === "Documents" ? "this phone's Documents folder" : "Downloads"}. Restore can read it back.
      </Choice>
      <Choice
        icon={FileSpreadsheet}
        title="Export history as a spreadsheet"
        disabled={busy != null}
        onClick={() => void run("csv", async () => setMessage({ tone: "info", text: `Saved to ${await exportCsv()}. Open it with Sheets, Excel or any spreadsheet app.` }))}
      >
        Every ticked day: date, habit, full or minimum, focus minutes.
      </Choice>
      {local ? (
        <>
          <Choice
            icon={History}
            title="Restore from a backup"
            disabled={busy != null}
            onClick={() =>
              void run("restore", async () => {
                const raw = await pickBackupFile();
                if (raw) setRestore(parseBackup(raw));
              })
            }
          >
            Replace this phone&apos;s habits with a backup file.
          </Choice>
          <Choice
            icon={CloudUpload}
            title="Upload to a Keizoku account"
            disabled={busy != null}
            onClick={async () => {
              await update({ pending: "upload" });
              void navigate("/sign-in");
            }}
          >
            Log in or create an account and copy this phone&apos;s habits into it.
          </Choice>
          <Choice icon={Trash2} title="Erase everything on this phone" disabled={busy != null} onClick={() => setErase(true)}>
            Delete all of Keizoku&apos;s data here and start over. You can export a backup first.
          </Choice>
        </>
      ) : (
        <>
          <Choice
            icon={CloudDownload}
            title="Keep my habits on this phone instead"
            disabled={busy != null}
            onClick={async () => {
              await update({ pending: "import" });
              void navigate("/import");
            }}
          >
            Copy your account onto this phone and use it offline. The account copy stays unless you delete it.
          </Choice>
          <Choice icon={LogOut} title="Sign out" disabled={busy != null} onClick={askToLeave}>
            Go back to choosing where to keep your habits.
          </Choice>
        </>
      )}
      {message && <Alert tone={message.tone} title={message.text} />}
    </Screen>
  );
}

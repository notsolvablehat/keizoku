import { Loader2 } from "@/components/pixel/icons";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Alert } from "@/components/arc/alert/alert";
import { Button } from "@/components/arc/button/button";
import { LOCAL_USER_ID } from "@/core/db";
import { backupSummary, exportData, type KeizokuBackup } from "@/core/transfer";
import { APP_HOME } from "@/lib/site";
import { signOut } from "../auth-client";
import { BIG_REQUEST_MS } from "@/lib/timed-fetch";
import { api } from "../data/remote";
import { localDb } from "../db/local";
import { update, useApp } from "../state";
import { useResetData } from "./reset";
import { Counts, Screen } from "./ui";

type Step =
  | { kind: "working" }
  | { kind: "has-data"; backup: KeizokuBackup }
  | { kind: "done"; backup: KeizokuBackup }
  | { kind: "error"; message: string };

/** Uploads the phone's habits into the account just signed in to, then offers to switch to it. */
export function UploadScreen() {
  const navigate = useNavigate();
  const reset = useResetData();
  const email = useApp().user?.email;
  const [step, setStep] = useState<Step>({ kind: "working" });

  const upload = async (backup: KeizokuBackup, replace: boolean) => {
    setStep({ kind: "working" });
    try {
      const res = await api("/api/m/import", { method: "POST", body: JSON.stringify({ backup, replace }) }, BIG_REQUEST_MS);
      const json = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (res.ok && json?.ok) return setStep({ kind: "done", backup });
      if (res.status === 400 && !replace && json?.error?.includes("already has data")) return setStep({ kind: "has-data", backup });
      setStep({ kind: "error", message: json?.error ?? "The upload didn't go through. Nothing on this phone changed." });
    } catch (err) {
      setStep({ kind: "error", message: (err as Error)?.message || "The upload didn't go through." });
    }
  };

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      let backup: KeizokuBackup;
      try {
        backup = await exportData(await localDb(), LOCAL_USER_ID);
      } catch {
        return setStep({ kind: "error", message: "Couldn't read this phone's habits. Nothing was uploaded." });
      }
      await upload(backup, false);
    })();
  }, []);

  const stayOnPhone = async () => {
    await signOut();
    await update({ pending: null });
    void navigate(APP_HOME, { replace: true });
  };
  const switchToAccount = async () => {
    await update({ mode: "remote", pending: null });
    reset();
    void navigate(APP_HOME, { replace: true });
  };

  switch (step.kind) {
    case "working":
      return (
        <Screen title="Uploading your habits" subtitle={`Copying this phone's habits into ${email ?? "your account"}.`}>
          <p className="flex items-center gap-2 text-[15px] text-(--text-secondary)">
            <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Uploading…
          </p>
        </Screen>
      );
    case "has-data":
      return (
        <Screen title="That account already has habits" subtitle={`${email ?? "The account"} isn't empty.`}>
          <Alert tone="warning" title="Uploading replaces everything in that account with what's on this phone.">This can&apos;t be undone.</Alert>
          <Counts c={backupSummary(step.backup)} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => void stayOnPhone()}>Cancel</Button>
            <Button variant="danger" onClick={() => void upload(step.backup, true)}>Replace and upload</Button>
          </div>
        </Screen>
      );
    case "done":
      return (
        <Screen
          title="Uploaded"
          subtitle={`This phone's habits are now in ${email ?? "your account"}.`}
          footer={
            <div className="grid gap-2">
              <Button variant="accent" size="lg" onClick={() => void switchToAccount()}>Use my account from now on</Button>
              <Button variant="ghost" onClick={() => void stayOnPhone()}>Stay on this phone only</Button>
            </div>
          }
        >
          <Counts c={backupSummary(step.backup)} />
          <Alert tone="info" title="The phone keeps its copy either way." />
        </Screen>
      );
    case "error":
      return (
        <Screen title="That didn't work" subtitle={step.message}>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => void stayOnPhone()}>Back</Button>
            <Button variant="accent" onClick={() => window.location.reload()}>Try again</Button>
          </div>
        </Screen>
      );
  }
}

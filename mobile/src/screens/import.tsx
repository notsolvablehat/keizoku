import { Loader2 } from "@/components/pixel/icons";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Alert } from "@/components/arc/alert/alert";
import { Button } from "@/components/arc/button/button";
import { LOCAL_USER_ID } from "@/core/db";
import { backupSummary, hasOwnData, importData, parseBackup, type KeizokuBackup } from "@/core/transfer";
import { APP_HOME } from "@/lib/site";
import { PasswordField } from "@/components/arc/password-field/password-field";
import { deleteAccount, signOut } from "../auth-client";
import { BIG_REQUEST_MS } from "@/lib/timed-fetch";
import { apiJSON } from "../data/remote";
import { localDb } from "../db/local";
import { update, useApp } from "../state";
import { useResetData } from "./reset";
import { Counts, Screen } from "./ui";

type Step =
  | { kind: "loading" }
  | { kind: "confirm-replace"; backup: KeizokuBackup }
  | { kind: "copying" }
  | { kind: "done"; backup: KeizokuBackup }
  | { kind: "confirm-delete"; backup: KeizokuBackup }
  | { kind: "deleting"; backup: KeizokuBackup }
  | { kind: "error"; message: string };

/**
 * Copies the signed-in account onto the phone, then switches the app to phone mode. The account copy
 * stays unless the person chooses to delete it (with a warning that it works as a backup).
 */
export function ImportScreen() {
  const navigate = useNavigate();
  const reset = useResetData();
  const { mode, user } = useApp();
  const email = user?.email;
  const [step, setStep] = useState<Step>({ kind: "loading" });
  const [password, setPassword] = useState("");
  const [wrong, setWrong] = useState<string | null>(null);

  const copy = async (backup: KeizokuBackup) => {
    setStep({ kind: "copying" });
    try {
      await importData(await localDb(), LOCAL_USER_ID, backup, { replace: true });
      setStep({ kind: "done", backup });
    } catch (err) {
      console.error(err);
      setStep({ kind: "error", message: "Couldn't save your habits on this phone. Nothing changed in your account." });
    }
  };

  // Once per visit (React's dev mode runs effects twice).
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      try {
        const backup = parseBackup(await apiJSON("/api/m/export", undefined, BIG_REQUEST_MS));
        if (await hasOwnData(await localDb(), LOCAL_USER_ID)) setStep({ kind: "confirm-replace", backup });
        else await copy(backup);
      } catch (err) {
        setStep({ kind: "error", message: (err as Error)?.message || "Couldn't download your account." });
      }
    })();
  }, []);

  /** Leave the server behind: forget the token and use the phone's copy from now on. */
  const finish = async (signOutFirst: boolean) => {
    if (signOutFirst) await signOut();
    else await update({ token: null, user: null });
    await update({ mode: "local", pending: null });
    reset();
    void navigate(APP_HOME, { replace: true });
  };

  const deleteServerCopy = async (backup: KeizokuBackup) => {
    setWrong(null);
    if (!password) return setWrong("Type your password to confirm.");
    setStep({ kind: "deleting", backup });
    const res = await deleteAccount(password);
    if (!res.ok) {
      setWrong(res.error);
      return setStep({ kind: "confirm-delete", backup });
    }
    await finish(false);
  };

  const cancel = async () => {
    // Started from Storage & backup while using the account: stay signed in and go back to the app.
    if (mode === "remote") {
      await update({ pending: null });
      return void navigate(APP_HOME, { replace: true });
    }
    await signOut();
    await update({ pending: null });
    void navigate("/", { replace: true });
  };

  switch (step.kind) {
    case "loading":
    case "copying":
      return (
        <Screen title="Copying your account" subtitle="Downloading your habits and saving them on this phone. This takes a few seconds.">
          <p className="flex items-center gap-2 text-[15px] text-(--text-secondary)">
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />
            {step.kind === "loading" ? "Downloading…" : "Saving on this phone…"}
          </p>
        </Screen>
      );
    case "confirm-replace":
      return (
        <Screen title="Replace the habits on this phone?" subtitle="This phone already has Keizoku data from before.">
          <Alert tone="warning" title="Copying your account replaces everything on this phone.">Export a backup first if you need it.</Alert>
          <Counts c={backupSummary(step.backup)} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => void cancel()}>Cancel</Button>
            <Button variant="danger" onClick={() => void copy(step.backup)}>Replace and copy</Button>
          </div>
        </Screen>
      );
    case "done":
      return (
        <Screen
          title="Your habits are on this phone"
          subtitle={`Everything from ${email ?? "your account"} was copied here. Keizoku now works offline.`}
          footer={
            <div className="grid gap-2">
              <Button variant="accent" size="lg" onClick={() => void finish(true)}>Start using Keizoku</Button>
              <Button variant="ghost" onClick={() => setStep({ kind: "confirm-delete", backup: step.backup })}>
                Delete the copy in my account
              </Button>
            </div>
          }
        >
          <Counts c={backupSummary(step.backup)} />
          <Alert tone="info" title="Your account still has a copy.">Keeping it works as a backup, and you can upload this phone&apos;s habits again any time.</Alert>
        </Screen>
      );
    case "confirm-delete":
    case "deleting":
      return (
        <Screen title="Delete your account?" subtitle={`This deletes ${email ?? "the account"} and everything in it from Keizoku's servers.`}>
          <Alert tone="warning" title="After this, your habits live only on this phone.">
            If the phone is lost or the app is uninstalled, they&apos;re gone, unless you export backups.
          </Alert>
          <PasswordField label="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {wrong && <Alert tone="danger" title={wrong} />}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button variant="ghost" disabled={step.kind === "deleting"} onClick={() => setStep({ kind: "done", backup: step.backup })}>Keep it</Button>
            <Button variant="danger" loading={step.kind === "deleting"} onClick={() => void deleteServerCopy(step.backup)}>Delete account</Button>
          </div>
        </Screen>
      );
    case "error":
      return (
        <Screen title="That didn't work" subtitle={step.message}>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => void cancel()}>Back</Button>
            <Button variant="accent" onClick={() => window.location.reload()}>Try again</Button>
          </div>
        </Screen>
      );
  }
}

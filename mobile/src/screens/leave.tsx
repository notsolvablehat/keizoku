import { useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router";
import { Alert } from "@/components/arc/alert/alert";
import { BottomSheet } from "@/components/arc/bottom-sheet/bottom-sheet";
import { Button } from "@/components/arc/button/button";
import { signOut } from "../auth-client";
import { exportBackup, SAVE_FOLDER } from "../backup";
import { clearLocalData } from "../db/local";
import { clearPhoneExtras } from "../phone-extras";
import { update, useApp } from "../state";
import { clearQuotaLock } from "../usage";
import { useResetData } from "./reset";

/**
 * Leaving: "Sign out" asks first. In phone mode there's no account, so "signing out" only goes back to the
 * start and every habit stays on the phone, readable by anyone who opens the app and picks phone mode again.
 * The sheet says that plainly and offers to erase it all instead. Erasing asks once more and offers a backup.
 */

let open = false;
const subs = new Set<() => void>();
const setOpen = (v: boolean) => {
  open = v;
  subs.forEach((s) => s());
};
const useOpen = () =>
  useSyncExternalStore(
    (s) => {
      subs.add(s);
      return () => subs.delete(s);
    },
    () => open,
    () => open,
  );

/** Opens the sign-out sheet. */
export const askToLeave = () => setOpen(true);

/** Wipes phone mode completely: the database, the reminders handed to Android and the widget. */
export async function eraseThisPhone() {
  await clearLocalData();
  await clearPhoneExtras();
  await clearQuotaLock();
}

/** The second step: are you sure, with a backup offered first. */
export function EraseConfirm({ onCancel, onErased }: { onCancel: () => void; onErased: () => void | Promise<void> }) {
  const [busy, setBusy] = useState<"export" | "erase" | null>(null);
  const [message, setMessage] = useState<{ tone: "info" | "warning"; text: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const run = async (key: "export" | "erase", fn: () => Promise<void>) => {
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
  return (
    <div className="grid gap-4 pt-1">
      <p className="text-[15px] leading-relaxed text-(--text-secondary)">
        This deletes every habit, ticked day, focus session and app limit kept on this phone. Keizoku then starts over at the intro. It can&apos;t be undone.
      </p>
      {message && <Alert tone={message.tone} title={message.text} />}
      <div className="grid gap-2">
        <Button
          variant={saved ? "ghost" : "secondary"}
          size="lg"
          disabled={busy != null}
          loading={busy === "export"}
          onClick={() =>
            void run("export", async () => {
              const where = await exportBackup();
              setSaved(true);
              setMessage({ tone: "info", text: `Backup saved to ${where}` });
            })
          }
        >
          {saved ? "Export another backup" : "Export a backup first"}
        </Button>
        <Button
          variant="danger"
          size="lg"
          disabled={busy != null}
          loading={busy === "erase"}
          onClick={() =>
            void run("erase", async () => {
              await eraseThisPhone();
              await onErased();
            })
          }
        >
          Erase everything on this phone
        </Button>
        <Button variant="ghost" disabled={busy != null} onClick={onCancel}>Cancel</Button>
      </div>
      <p className="-mt-2 text-center text-xs text-(--text-muted)">Backups are saved to {SAVE_FOLDER}.</p>
    </div>
  );
}

/** The sheet behind "Sign out"; mounted once (App.tsx), opened by askToLeave(). */
export function LeaveSheet() {
  const isOpen = useOpen();
  const { mode, user } = useApp();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const reset = useResetData();
  const [step, setStep] = useState<"ask" | "erase">("ask");
  const [busy, setBusy] = useState(false);

  const close = () => {
    setOpen(false);
    setStep("ask");
  };
  /** Back to the intro: signed out of the account, or out of phone mode (its data stays unless erased). */
  const leave = async () => {
    setBusy(true);
    try {
      if (mode !== "local") {
        await signOut();
        await clearPhoneExtras();
      }
      await update({ mode: null, pending: null });
      reset();
      void navigate("/welcome", { replace: true });
    } finally {
      setBusy(false);
      close();
    }
  };

  const local = mode === "local";
  const title = !local ? "Sign out of Keizoku?" : step === "erase" ? "Erase everything on this phone?" : "Go back to the start?";
  return (
    <BottomSheet open={isOpen} onOpenChange={(o) => (o ? setOpen(true) : close())} title={title} detents={[local && step === "erase" ? 0.72 : 0.52]}>
      {!local ? (
        <div className="grid gap-4 pt-1">
          <p className="text-[15px] leading-relaxed text-(--text-secondary)">
            Your habits stay in your account{user?.email ? ` (${user.email})` : ""}. Log in again to see them here. Reminders on this phone stop until then.
          </p>
          <div className="grid gap-2">
            <Button variant="accent" size="lg" loading={busy} onClick={() => void leave()}>Sign out</Button>
            <Button variant="ghost" onClick={close}>Cancel</Button>
          </div>
        </div>
      ) : step === "erase" ? (
        <EraseConfirm
          onCancel={() => setStep("ask")}
          onErased={async () => {
            await qc.cancelQueries();
            await leave();
          }}
        />
      ) : (
        <div className="grid gap-4 pt-1">
          <p className="text-[15px] leading-relaxed text-(--text-secondary)">
            There&apos;s no account to sign out of: your habits are kept on this phone, and they stay here. Anyone who opens Keizoku on this phone can pick
            &ldquo;Just on this phone&rdquo; and see them.
          </p>
          <p className="text-[13px] leading-normal text-(--text-muted)">To keep them private, turn on App lock in Settings. To remove them, erase everything.</p>
          <div className="grid gap-2">
            <Button variant="secondary" size="lg" loading={busy} onClick={() => void leave()}>Go to start</Button>
            <Button variant="danger" size="lg" onClick={() => setStep("erase")}>Erase everything on this phone</Button>
            <Button variant="ghost" onClick={close}>Cancel</Button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}

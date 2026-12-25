import { Bell, CircleHelp, Database, FileText, LogOut, Mail, Shield, Trash2 } from "@/components/pixel/icons";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Alert } from "@/components/arc/alert/alert";
import { BottomSheet } from "@/components/arc/bottom-sheet/bottom-sheet";
import { Button } from "@/components/arc/button/button";
import SegmentedControl from "@/components/arc/segmented-control/segmented-control";
import { setTheme, useTheme, type Theme } from "@/lib/theme";
import { PasswordField } from "@/components/arc/password-field/password-field";
import { deleteAccount } from "../auth-client";
import { verify } from "../lock";
import { askPermission, sendTestNotification } from "../notifications/schedule";
import { clearPhoneExtras } from "../phone-extras";
import { settings, useSettings } from "../settings-store";
import { SERVER_URL, update, useApp } from "../state";
import { clearQuotaLock } from "../usage";
import { askToLeave } from "./leave";
import { useResetData } from "./reset";
import { LinkRow, Screen, Section, SwitchRow } from "./ui";

/** The app's settings: reminders, app lock, storage, help, contact, and leaving or deleting the account. */
export function SettingsScreen() {
  const navigate = useNavigate();
  const { mode, user } = useApp();
  const { notify, lock } = useSettings();
  const [note, setNote] = useState<{ tone: "info" | "warning"; text: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const theme = useTheme();
  const local = mode === "local";

  const setMain = async (on: boolean) => {
    setNote(null);
    if (on && !(await askPermission())) {
      setNote({ tone: "warning", text: "Android isn't letting Keizoku notify. Allow it in Settings › Apps › Keizoku › Notifications." });
      return;
    }
    await settings.setNotify({ on, asked: true });
  };

  const setLock = async (on: boolean) => {
    setNote(null);
    // On: nobody locks themselves out with a lock their phone doesn't have. Off: not by whoever picked up the phone.
    const r = await verify(`Confirm it's you to turn ${on ? "on" : "off"} App lock.`);
    if (!r.ok) return setNote({ tone: "warning", text: r.message });
    await settings.set({ lock: on });
  };

  const open = (path: string) => window.open(`${SERVER_URL}${path}`, "_blank");

  return (
    <Screen title="Settings" subtitle={local ? "Your habits are kept on this phone." : user ? `Signed in as ${user.email}` : undefined} back={-1}>
      {note && <Alert tone={note.tone} title={note.text} />}
      <Section title="Appearance">
        <div className="py-3">
          <SegmentedControl
            label="Theme"
            fullWidth
            value={theme}
            onValueChange={(v) => setTheme(v as Theme)}
            options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]}
          />
        </div>
      </Section>
      <Section title="Reminders">
        <SwitchRow title="Reminders" detail="Planned on this phone. Nothing is sent to a server." checked={notify.on} onChange={(v) => void setMain(v)} />
        <SwitchRow
          title="At each habit's time"
          detail="Set a time on a habit's page. Skipped once it's done."
          checked={notify.reminders}
          disabled={!notify.on}
          onChange={(v) => void settings.setNotify({ reminders: v })}
        />
        <SwitchRow
          title="Don't miss twice"
          detail="The day after a miss, a friendly nudge 30 minutes before the habit's time."
          checked={notify.nudges}
          disabled={!notify.on}
          onChange={(v) => void settings.setNotify({ nudges: v })}
        />
        <TestNotificationRow />
      </Section>
      <Section title="Security">
        <SwitchRow title="App lock" detail="Ask for your fingerprint, face or screen lock when Keizoku opens." checked={lock} onChange={(v) => void setLock(v)} />
      </Section>
      <Section title="Data">
        <LinkRow icon={Database} title="Storage & backup" detail={local ? "On this phone. Back up, restore or move to an account." : "In your account. Back up, or keep on this phone."} onClick={() => void navigate("/storage")} />
      </Section>
      <Section title="Help">
        <LinkRow icon={CircleHelp} title="Help" onClick={() => void navigate("/help")} />
        <LinkRow icon={Mail} title="Contact us" onClick={() => void navigate("/contact")} />
        <LinkRow icon={Shield} title="Privacy policy" onClick={() => open("/privacy")} />
        <LinkRow icon={FileText} title="Terms" onClick={() => open("/terms")} />
      </Section>
      <Section title="Account">
        <LinkRow icon={LogOut} title={local ? "Go back to the start" : "Sign out"} onClick={askToLeave} />
        {!local && user && <LinkRow icon={Trash2} title="Delete account" detail="Deletes your account and every habit in it." onClick={() => setDeleting(true)} />}
      </Section>
      <DeleteAccountSheet open={deleting} onClose={() => setDeleting(false)} />
    </Screen>
  );
}

/** Deleting the Keizoku account (Google Play requires it in the app). Needs the password; everything cascades. */
function DeleteAccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const reset = useResetData();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setError(null);
    if (!password) return setError("Type your password to confirm.");
    setBusy(true);
    const r = await deleteAccount(password);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    await clearPhoneExtras();
    await clearQuotaLock();
    await update({ mode: null, pending: null });
    reset();
    onClose();
    void navigate("/welcome", { replace: true });
  };
  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Delete your account?"
      description="This deletes your account and every habit, ticked day and app limit in it from Keizoku's servers. It can't be undone. Export a backup first if you want to keep them."
      detents={[0.62]}
    >
      <div className="flex flex-col gap-3 pt-2">
        <PasswordField label="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <Alert tone="danger" title={error} />}
        <Button variant="danger" size="lg" loading={busy} onClick={() => void go()}>Delete my account</Button>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </BottomSheet>
  );
}

/**
 * The test notification's row: while it's on its way the row is disabled and counts down in place,
 * then says what happened right under the button, so it's never mistaken for doing nothing.
 */
function TestNotificationRow() {
  const [phase, setPhase] = useState<{ kind: "idle" } | { kind: "waiting"; left: number } | { kind: "done" | "blocked" | "unsupported" }>({ kind: "idle" });
  useEffect(() => {
    if (phase.kind !== "waiting") return;
    const t = setTimeout(() => setPhase(phase.left <= 1 ? { kind: "done" } : { kind: "waiting", left: phase.left - 1 }), 1000);
    return () => clearTimeout(t);
  }, [phase]);

  const busy = phase.kind === "waiting";
  const status =
    phase.kind === "waiting"
      ? { tone: "text-(--accent)", text: `On its way. Arriving in ${phase.left}s… lock the phone to see it pop up.` }
      : phase.kind === "done"
        ? { tone: "text-(--accent)", text: "Sent. Pull down the notification shade if you missed it." }
        : phase.kind === "blocked"
          ? { tone: "text-(--text-secondary)", text: "Android isn't letting Keizoku notify. Allow it in Settings › Apps › Keizoku › Notifications." }
          : phase.kind === "unsupported"
            ? { tone: "text-(--text-secondary)", text: "Notifications only work in the Android app." }
            : null;

  return (
    <div>
      <LinkRow
        icon={Bell}
        title={busy ? "Sending…" : "Send a test notification"}
        detail="Arrives in 5 seconds."
        disabled={busy}
        onClick={async () => {
          setPhase({ kind: "waiting", left: 5 });
          const r = await sendTestNotification(5);
          if (r !== "sent") setPhase({ kind: r });
        }}
      />
      {status && (
        <p role="status" className={`-mt-1 pb-3 pl-[33px] text-[13px] leading-snug ${status.tone}`}>
          {status.text}
        </p>
      )}
    </div>
  );
}

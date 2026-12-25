import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { BiometryType, NativeBiometric } from "@capgo/capacitor-native-biometric";
import { Lock } from "@/components/pixel/icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/arc/button/button";
import { SproutMark } from "@/components/icons";
import { hideInRecents } from "./usage";
import { settings, useSettings } from "./settings-store";

/**
 * App lock: when it's on, Keizoku asks for a fingerprint, face or the phone's screen lock on opening,
 * and again after a minute in the background. Turned on and off in Settings.
 */

const AWAY_MS = 60_000;

/** Fingerprint, face, or the phone's PIN, pattern or password. */
export async function verify(reason: string): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!Capacitor.isNativePlatform()) return { ok: true };
  try {
    const { isAvailable } = await NativeBiometric.isAvailable({ useFallback: true });
    if (!isAvailable) return { ok: false, message: "Set up a fingerprint, face unlock or screen lock on your phone first." };
    await NativeBiometric.verifyIdentity({
      title: "Unlock Keizoku",
      reason,
      allowedBiometryTypes: [
        BiometryType.FINGERPRINT,
        BiometryType.FACE_AUTHENTICATION,
        BiometryType.IRIS_AUTHENTICATION,
        BiometryType.DEVICE_CREDENTIAL,
      ],
    });
    return { ok: true };
  } catch {
    return { ok: false, message: "Not unlocked." };
  }
}

/**
 * A modal <dialog>: the browser puts it above everything, open sheets included, and makes the rest of the
 * page unreachable (touch, keyboard and screen readers). The app stays mounted, so nothing in progress is lost.
 */
function LockCover({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const show = () => {
      if (d.isConnected && !d.open) d.showModal();
    };
    const keep = (e: Event) => e.preventDefault();
    show();
    d.addEventListener("cancel", keep);
    d.addEventListener("close", show); // Android may close it on a second Back anyway
    return () => {
      d.removeEventListener("cancel", keep);
      d.removeEventListener("close", show);
      if (d.open) d.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Keizoku is locked"
      className="pointer-events-auto fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-(--background) p-0 text-(--text-primary) backdrop:bg-(--background)"
    >
      <div className="flex h-full flex-col items-center justify-center gap-6 px-8 text-center">{children}</div>
    </dialog>
  );
}

export function LockGate({ children }: { children: React.ReactNode }) {
  const { loaded, lock } = useSettings();
  // Locked at launch only if the lock was already on; turning it on in Settings doesn't lock you out.
  // Null until the saved setting is read, so the app isn't drawn (even for a frame) before the lock.
  const [locked, setLocked] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Until the first unlock nothing is drawn at all; after that the app stays mounted behind the lock.
  const [opened, setOpened] = useState(false);
  const awayAt = useRef<number | null>(null);
  const asking = useRef(false);

  useEffect(() => {
    void settings.load().then(() => {
      setLocked(settings.get().lock);
      setOpened(!settings.get().lock);
    });
  }, []);

  const ask = useCallback(() => {
    if (asking.current) return Promise.resolve();
    asking.current = true;
    return verify("Confirm it's you to open your habits.").then((r) => {
      asking.current = false;
      setError(r.ok ? null : r.message);
      if (r.ok) {
        setLocked(false);
        setOpened(true);
      }
    });
  }, []);

  useEffect(() => {
    if (loaded) void hideInRecents(lock);
  }, [loaded, lock]);

  useEffect(() => {
    if (loaded && lock && locked) void ask();
  }, [loaded, lock, locked, ask]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const sub = CapApp.addListener("appStateChange", ({ isActive }) => {
      if (!isActive) awayAt.current = Date.now();
      else if (awayAt.current && Date.now() - awayAt.current > AWAY_MS && settings.get().lock && !asking.current) setLocked(true);
    });
    return () => void sub.then((h) => h.remove());
  }, []);

  if (!loaded || locked === null) return null;
  return (
    <>
      {opened && children}
      {lock && locked && (
        <LockCover>
          <SproutMark size={64} />
          <div className="grid justify-items-center gap-2">
            <Lock size={28} strokeWidth={1.75} className="text-(--text-secondary)" aria-hidden="true" />
            <p className="text-[15px] text-(--text-secondary)">Keizoku is locked</p>
            {error && <p className="text-[13px] text-(--text-muted)">{error}</p>}
          </div>
          <Button variant="accent" size="lg" onClick={() => void ask()}>
            Unlock
          </Button>
        </LockCover>
      )}
    </>
  );
}

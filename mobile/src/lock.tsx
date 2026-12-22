import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { BiometryType, NativeBiometric } from "@capgo/capacitor-native-biometric";
import { Lock } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/arc/button/button";
import { SproutMark } from "@/components/icons";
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

export function LockGate({ children }: { children: React.ReactNode }) {
  const { loaded, lock } = useSettings();
  // Locked at launch only if the lock was already on; turning it on in Settings doesn't lock you out.
  // Null until the saved setting is read, so the app isn't drawn (even for a frame) before the lock.
  const [locked, setLocked] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const awayAt = useRef<number | null>(null);
  const asking = useRef(false);

  useEffect(() => {
    void settings.load().then(() => setLocked(settings.get().lock));
  }, []);

  const ask = useCallback(() => {
    if (asking.current) return Promise.resolve();
    asking.current = true;
    return verify("Confirm it's you to open your habits.").then((r) => {
      asking.current = false;
      setError(r.ok ? null : r.message);
      if (r.ok) setLocked(false);
    });
  }, []);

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
      {children}
      {lock && locked && (
        // Covers the app, which stays mounted underneath, so nothing in progress is lost.
        <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-6 bg-(--background) px-8 text-center">
          <SproutMark size={64} />
          <div className="grid justify-items-center gap-2">
            <Lock size={28} strokeWidth={1.75} className="text-(--text-secondary)" aria-hidden="true" />
            <p className="text-[15px] text-(--text-secondary)">Keizoku is locked</p>
            {error && <p className="text-[13px] text-(--text-muted)">{error}</p>}
          </div>
          <Button variant="accent" size="lg" onClick={() => void ask()}>
            Unlock
          </Button>
        </div>
      )}
    </>
  );
}

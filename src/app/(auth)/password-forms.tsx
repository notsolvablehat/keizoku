"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/arc/alert/alert";
import { Button } from "@/components/arc/button/button";
import { Input } from "@/components/arc/input/input";
import { PasswordStrength } from "@/components/arc/password-strength/password-strength";
import { authClient } from "@/lib/auth-client";

const PASSWORD_MIN = 10; // matches the server (lib/auth.ts)

function Note({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-4 text-center text-[15px] leading-relaxed text-(--text-secondary)">{children}</div>;
}

/** Forgot password: emails a reset link. Says the same thing whether or not the email has an account. */
export function ForgotPasswordForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const to = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(to)) return setError("Enter the email you signed up with.");
    setError(null);
    setBusy(true);
    const res = await authClient.requestPasswordReset({ email: to, redirectTo: "/reset-password" });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "Couldn't send the email. Try again in a moment.");
    setSentTo(to);
  };

  if (sentTo) {
    return (
      <Note>
        <p role="status">
          If <span className="font-medium text-(--foreground)">{sentTo}</span> has a Keizoku account, a link to choose
          a new password is on its way. It works for one hour.
        </p>
        <p>Nothing after a few minutes? Check your spam folder, or write to us on the contact page.</p>
        <div className="flex justify-center gap-2">
          <Button variant="secondary" onClick={() => router.push("/contact")}>Contact</Button>
          <Button variant="accent" onClick={() => router.push("/sign-in")}>Back to sign in</Button>
        </div>
      </Note>
    );
  }

  return (
    <>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Input label="Email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        {error && <Alert tone="danger" title={error} />}
        <Button type="submit" variant="accent" size="lg" loading={busy} className="mt-1">
          Send reset link
        </Button>
      </form>
      <div className="flex items-center justify-center gap-1 text-sm text-(--text-secondary)">
        Remembered it?
        <Button variant="ghost" size="sm" onClick={() => router.push("/sign-in")}>
          Sign in
        </Button>
      </div>
    </>
  );
}

/** The page the emailed link opens: a new password, then sign in. A bad or old link says so. */
export function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (!token || params.get("error")) {
    return (
      <Note>
        <p role="alert">This reset link has expired or was already used.</p>
        <div className="flex justify-center">
          <Button variant="accent" onClick={() => router.push("/forgot-password")}>Send a new link</Button>
        </div>
      </Note>
    );
  }
  if (done) {
    return (
      <Note>
        <p role="status">Your password is changed, and every device was signed out. Sign in with the new one.</p>
        <div className="flex justify-center">
          <Button variant="accent" onClick={() => router.replace("/sign-in")}>Sign in</Button>
        </div>
      </Note>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < PASSWORD_MIN) return setError(`Use at least ${PASSWORD_MIN} characters.`);
    setError(null);
    setBusy(true);
    const res = await authClient.resetPassword({ newPassword: password, token });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "Couldn't change the password. Ask for a new link.");
    setDone(true);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <PasswordStrength
        label="New password"
        autoComplete="new-password"
        maxLength={128}
        value={password}
        onValueChange={(v) => setPassword(v)}
        shortLength={PASSWORD_MIN}
      />
      {error && <Alert tone="danger" title={error} />}
      <Button type="submit" variant="accent" size="lg" loading={busy} className="mt-1">
        Change password
      </Button>
    </form>
  );
}

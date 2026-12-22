"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn, signUp } from "@/lib/auth-client";
import { APP_HOME } from "@/lib/site";
import { Alert } from "../arc/alert/alert";
import { Button } from "../arc/button/button";
import { Input } from "../arc/input/input";
import { PasswordField } from "../arc/password-field/password-field";
import { PasswordStrength } from "../arc/password-strength/password-strength";
import { SproutMark } from "../icons";

/** Sign in and sign up share one form. Works on the website (cookie) and in the app (bearer token). */
export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const up = mode === "sign-up";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (up && !name.trim()) return setError("What should Keizoku call you?");
    if (password.length < 10) return setError("Use at least 10 characters for your password.");
    setBusy(true);
    const res = up
      ? await signUp.email({ name: name.trim(), email: email.trim(), password })
      : await signIn.email({ email: email.trim(), password });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "That didn't work. Try again.");
    router.replace(APP_HOME);
    router.refresh();
  };

  return (
    <main className="pt-safe mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6 pb-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <SproutMark size={72} />
        <h1 className="text-[28px] font-bold tracking-tight">{up ? "Start your chain" : "Welcome back"}</h1>
        <p className="text-[15px] text-(--text-secondary)">{up ? "One account for the app and the website." : "Sign in to pick up where you left off."}</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {up && <Input label="Name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
        <Input label="Email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        {up ? (
          <PasswordStrength
            label="Password"
            autoComplete="new-password"
            value={password}
            onValueChange={(v) => setPassword(v)}
            shortLength={10}
          />
        ) : (
          <PasswordField label="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        )}
        {!up && (
          <Button type="button" variant="ghost" size="sm" className="-mt-2 self-end" onClick={() => router.push("/forgot-password")}>
            Forgot password?
          </Button>
        )}
        {error && <Alert tone="danger" title={error} />}
        <Button type="submit" variant="accent" size="lg" loading={busy} className="mt-1">
          {up ? "Create account" : "Sign in"}
        </Button>
      </form>
      <div className="flex items-center justify-center gap-1 text-sm text-(--text-secondary)">
        {up ? "Already have an account?" : "New here?"}
        <Button variant="ghost" size="sm" onClick={() => router.push(up ? "/sign-in" : "/sign-up")}>
          {up ? "Sign in" : "Create an account"}
        </Button>
      </div>
    </main>
  );
}

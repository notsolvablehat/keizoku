import { Cloud, Smartphone } from "@/components/pixel/icons";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { Alert } from "@/components/arc/alert/alert";
import { BottomSheet } from "@/components/arc/bottom-sheet/bottom-sheet";
import { Button } from "@/components/arc/button/button";
import { Input } from "@/components/arc/input/input";
import { PasswordField } from "@/components/arc/password-field/password-field";
import { PasswordStrength } from "@/components/arc/password-strength/password-strength";
import { APP_HOME } from "@/lib/site";
import { signIn, signOut, signUp } from "../auth-client";
import { SERVER_URL, update, useApp } from "../state";
import { useResetData } from "./reset";
import { FooterLink, NativeScreen, OptionCard, ScreenTitle } from "./ui";

/**
 * Log in and sign up, as full-screen forms. Rules match the website (min 10 characters, src/lib/auth.ts).
 *
 * After logging in, a sheet asks where the data should live: stay in the account, or move it onto the
 * phone. A log-in started from Storage & backup to upload the phone's data goes straight to the upload.
 */

const PASSWORD_MIN = 10;

/** Leaving log-in or sign-up: back to Storage & backup (phone mode) or the intro, cancelling any copy or upload. */
function useLeave() {
  const { mode, token } = useApp();
  return {
    back: mode === "local" ? "/storage" : "/welcome",
    onBack: async () => {
      // Signed in here but never finished (the sheet was dismissed): forget that session.
      if (mode !== "remote" && token) await signOut();
      await update({ pending: null });
    },
  };
}

export function SignInScreen() {
  const navigate = useNavigate();
  const reset = useResetData();
  const { mode, token, pending } = useApp();
  const leave = useLeave();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [choice, setChoice] = useState<"account" | "phone">("account");

  if (mode === "remote" && token && !pending) return <Navigate to={APP_HOME} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await signIn.email({ email: email.trim(), password });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "Could not sign you in");
    if (pending === "upload") return void navigate("/upload", { replace: true });
    setSheet(true);
  };

  const onContinue = async () => {
    setSheet(false);
    if (choice === "phone") {
      await update({ pending: "import" });
      return void navigate("/import", { replace: true });
    }
    await update({ mode: "remote", pending: null });
    reset();
    void navigate(APP_HOME, { replace: true });
  };

  return (
    <NativeScreen
      back={leave.back}
      onBack={leave.onBack}
      footer={
        <>
          <Button type="submit" form="sign-in" variant="accent" size="lg" loading={busy} className="w-full">
            Log in
          </Button>
          <FooterLink onClick={() => void navigate("/sign-up", { replace: true })}>
            New to Keizoku? <span className="font-medium text-(--accent)">Create an account</span>
          </FooterLink>
        </>
      }
    >
      <ScreenTitle
        title="Welcome back"
        subtitle={pending === "upload" ? "Log in to the account this phone's habits should go into." : "Log in to your Keizoku account."}
      />
      <form id="sign-in" onSubmit={submit} className="flex flex-col gap-4 pb-6" noValidate>
        <Input label="Email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField label="Password" autoComplete="current-password" maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
        {/* The reset is emailed and finished on the website, so this opens the browser. */}
        <a
          href={`${SERVER_URL}/forgot-password`}
          target="_blank"
          rel="noreferrer"
          className="-mt-1 self-end text-sm text-(--text-secondary) underline-offset-2 active:underline"
        >
          Forgot password?
        </a>
        {error && <Alert tone="danger" title={error} />}
      </form>
      <BottomSheet open={sheet} onOpenChange={setSheet} title="You're in. Where should your habits live?" detents={[0.58]}>
        <div role="radiogroup" className="mt-2 mb-5 grid gap-2.5">
          <OptionCard selected={choice === "account"} onSelect={() => setChoice("account")} icon={Cloud} title="Keep them in my account">
            The same habits here and on the website.
          </OptionCard>
          <OptionCard selected={choice === "phone"} onSelect={() => setChoice("phone")} icon={Smartphone} title="Move them to this phone">
            Copies everything here and works offline. The account copy stays as a backup until you delete it.
          </OptionCard>
        </div>
        <Button variant="accent" size="lg" className="w-full" onClick={() => void onContinue()}>
          Continue
        </Button>
      </BottomSheet>
    </NativeScreen>
  );
}

export function SignUpScreen() {
  const navigate = useNavigate();
  const reset = useResetData();
  const { mode, token, pending } = useApp();
  const leave = useLeave();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (mode === "remote" && token && !pending) return <Navigate to={APP_HOME} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (Array.from(password).length < PASSWORD_MIN) return setError(`Use at least ${PASSWORD_MIN} characters for your password.`);
    setBusy(true);
    const res = await signUp.email({ name: name.trim() || email.trim().split("@")[0], email: email.trim(), password });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "Could not create your account");
    if (pending === "upload") return void navigate("/upload", { replace: true });
    // A new account has nothing to copy: use it straight away, starting with a first habit.
    await update({ mode: "remote", pending: null });
    reset();
    void navigate("/first-habit", { replace: true });
  };

  return (
    <NativeScreen
      back={leave.back}
      onBack={leave.onBack}
      footer={
        <>
          <Button type="submit" form="sign-up" variant="accent" size="lg" loading={busy} className="w-full">
            Create account
          </Button>
          <p className="mt-3 text-center text-xs text-(--text-muted)">
            By creating an account you agree to the{" "}
            <a href={`${SERVER_URL}/terms`} target="_blank" rel="noreferrer" className="underline underline-offset-2">Terms</a> and{" "}
            <a href={`${SERVER_URL}/privacy`} target="_blank" rel="noreferrer" className="underline underline-offset-2">Privacy Policy</a>.
          </p>
          <FooterLink onClick={() => void navigate("/sign-in", { replace: true })}>
            Already have an account? <span className="font-medium text-(--accent)">Log in</span>
          </FooterLink>
        </>
      }
    >
      <ScreenTitle title="Create your account" subtitle="Your habits sync with the website and stay backed up." />
      <form id="sign-up" onSubmit={submit} className="flex flex-col gap-4 pb-6" noValidate>
        <Input label="Your name" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="Email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordStrength label="Password" autoComplete="new-password" value={password} onValueChange={(v) => setPassword(v)} shortLength={PASSWORD_MIN} />
        {error && <Alert tone="danger" title={error} />}
      </form>
    </NativeScreen>
  );
}

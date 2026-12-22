import type { Metadata } from "next";
import { AuthCard } from "../auth-card";
import { ForgotPasswordForm } from "../password-forms";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Get a link to choose a new Keizoku password.",
  alternates: { canonical: "/forgot-password" },
};

export default function ForgotPasswordPage() {
  return (
    <AuthCard title="Forgot your password?" subtitle="Enter your email and we'll send a link to choose a new one.">
      <ForgotPasswordForm />
    </AuthCard>
  );
}

import { AuthForm } from "@/components/screens/auth-form";

export const metadata = { title: "Sign in" };

export default function Page() {
  return <AuthForm mode="sign-in" />;
}

import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getSessionUser } from "@/server/session";

export const metadata = { robots: { index: false } };

/** Every signed-in page: checks the session on the server, then the shared shell with the dock. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in?ended=1");
  return <AppShell>{children}</AppShell>;
}

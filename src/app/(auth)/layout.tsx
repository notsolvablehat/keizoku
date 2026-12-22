import { SiteFooter } from "@/components/site-footer";

/** Sign in, sign up and password pages: the form fills the screen, the footer links sit under it. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col [&>main]:min-h-0 [&>main]:w-full [&>main]:flex-1">
      {children}
      <SiteFooter />
    </div>
  );
}

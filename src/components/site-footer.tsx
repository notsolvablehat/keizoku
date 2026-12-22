import Link from "next/link";
import { SITE_NAME } from "@/lib/site";

const LINKS: { href: string; label: string }[] = [
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/delete-account", label: "Delete account" },
];

/** The website's footer: © line and the public pages (Google Play links to privacy and account deletion). */
export function SiteFooter({ extra = [], className = "" }: { extra?: { href: string; label: string }[]; className?: string }) {
  return (
    <footer className={`border-t border-(--border) ${className}`}>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-5 text-[13px] text-(--text-muted)">
        <span>
          © {new Date().getFullYear()} {SITE_NAME}
        </span>
        <nav aria-label="Footer" className="-mx-2 flex flex-wrap">
          {[...extra, ...LINKS].map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center px-2 transition-colors hover:text-(--foreground)">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}

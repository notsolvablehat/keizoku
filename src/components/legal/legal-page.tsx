import Link from "next/link";
import type { ReactNode } from "react";
import { SproutMark } from "@/components/icons";
import { SiteFooter } from "@/components/site-footer";
import { SITE_NAME } from "@/lib/site";

/** A plain reading page (privacy, terms, contact, account deletion, the owner's inbox): the mark, a title, the text. */
export function LegalPage({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-(--border)">
        <div className="mx-auto flex h-16 max-w-[720px] items-center px-6">
          <Link href="/" aria-label={`${SITE_NAME} home`} className="flex items-center gap-2.5">
            <SproutMark size={30} />
            <span className="text-lg font-bold tracking-tight">{SITE_NAME}</span>
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[720px] flex-1 px-6 py-12 sm:py-16">
        <h1 className="text-[36px] leading-[1.05] font-bold tracking-tight sm:text-[44px]">{title}</h1>
        {updated && <p className="mt-3 text-sm text-(--text-muted)">Last updated {updated}</p>}
        <div className="legal-prose mt-10">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

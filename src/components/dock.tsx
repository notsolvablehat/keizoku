"use client";
import { ChevronRight, CircleCheck, LayoutGrid, ListChecks, Plus, Timer, type PixelIcon } from "@/components/pixel/icons";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BottomSheet } from "./arc/bottom-sheet/bottom-sheet";
import { Button } from "./arc/button/button";
import { PixelName, PixelSprout } from "./pixel/logo";
import { ExpandingButtonGroup } from "./arc/expanding-button-group/expanding-button-group";

const TABS: { href: string; label: string; icon: PixelIcon }[] = [
  { href: "/today", label: "Today", icon: CircleCheck },
  { href: "/history", label: "History", icon: LayoutGrid },
  { href: "/quotas", label: "Quotas", icon: Timer },
  { href: "/habits", label: "Habits", icon: ListChecks },
];

const FULL_SCREEN = ["/habits/new", "/habits/edit", "/quotas/new", "/goals", "/focus"];

/**
 * The floating dock: uiarc's ExpandingButtonGroup as a tab bar (the current page shows its label and a lime icon), and the
 * lime + that opens the add menu in a uiarc BottomSheet. Full-screen flows (forms, focus) have their own close/back: no dock.
 * On computers it is a sidebar instead, on every page.
 */
export function Dock({ anchors, quotas }: { anchors: number; quotas: number }) {
  const path = usePathname();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const fullScreen = FULL_SCREEN.some((p) => path.startsWith(p));
  const current = TABS.find((t) => path === t.href || path.startsWith(`${t.href}/`))?.href ?? null;
  const go = (href: string) => {
    setAdding(false);
    router.push(href);
  };

  // Pages without a tab of their own belong to the one they open from.
  const section = path.startsWith("/week") || path.startsWith("/focus") ? "/today" : path.startsWith("/goals") ? "/habits" : TABS.find((t) => path.startsWith(t.href))?.href;

  return (
    <>
      <nav aria-label="Pages" className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col gap-1 border-r border-(--border) bg-(--surface) px-4 py-7 lg:flex">
        <span className="mb-6 flex items-center gap-2.5 px-2">
          <PixelSprout size={32} inks={{ soil: "var(--border-strong)", stem: "var(--foreground)", small: "var(--foreground)", big: "var(--accent)" }} />
          <PixelName />
        </span>
        {TABS.map((t) => (
          <button
            key={t.href}
            type="button"
            aria-current={section === t.href ? "page" : undefined}
            onClick={() => go(t.href)}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium transition-colors ${section === t.href ? "bg-(--surface-muted) text-(--foreground)" : "text-(--text-secondary) hover:bg-(--surface-muted) hover:text-(--foreground)"}`}
          >
            <t.icon size={20} className={section === t.href ? "text-(--accent)" : ""} aria-hidden="true" />
            {t.label}
          </button>
        ))}
        <Button variant="accent" size="lg" onClick={() => setAdding(true)} className="mt-4">
          <Plus size={18} aria-hidden="true" />Add
        </Button>
      </nav>
      {!fullScreen && <nav
        aria-label="Pages"
        className="fixed bottom-[calc(22px+env(safe-area-inset-bottom))] left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full lg:hidden border border-(--border) bg-(--surface) p-1.5 shadow-(--shadow-floating)"
      >
        <ExpandingButtonGroup
          navigation
          size="lg"
          label="Pages"
          defaultExpanded={current}
          className="!border-0 !p-0"
          items={TABS.map((t) => ({ id: t.href, label: t.label, icon: <t.icon />, onSelect: () => router.push(t.href) }))}
        />
        <Button variant="accent" size="lg" aria-label="Add a habit or quota" onClick={() => setAdding(true)} className="!size-12 !min-h-12 !rounded-full !p-0">
          <Plus size={24} strokeWidth={2.2} aria-hidden="true" />
        </Button>
      </nav>}
      <BottomSheet
        open={adding}
        onOpenChange={setAdding}
        title="Add something"
        description={`${anchors} of 5 habits and ${quotas} app ${quotas === 1 ? "limit" : "limits"}`}
        detents={[0.42]}
      >
        <div className="flex flex-col gap-2 px-1 pb-2">
          <AddRow title="New habit" sub="Something small to do on most days" icon={ListChecks} onGo={() => go("/habits/new")} />
          <AddRow title="New app quota" sub="A monthly pool of hours for one app" icon={Timer} onGo={() => go("/quotas/new")} />
        </div>
      </BottomSheet>
    </>
  );
}

function AddRow({ title, sub, icon: I, onGo }: { title: string; sub: string; icon: PixelIcon; onGo: () => void }) {
  return (
    <Button variant="secondary" size="lg" onClick={onGo} className="!h-auto !min-h-16 !w-full !justify-start !px-3.5 !py-2.5 row-button">
      <span className="flex w-full items-center gap-3 text-left">
        <span className="grid size-10 flex-none place-items-center rounded-xl bg-(--accent-subtle) text-(--accent)">
          <I size={20} aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[15px] font-semibold text-(--foreground)">{title}</span>
          <span className="truncate text-[13px] font-normal text-(--text-secondary)">{sub}</span>
        </span>
        <ChevronRight size={18} className="flex-none text-(--text-muted)" aria-hidden="true" />
      </span>
    </Button>
  );
}

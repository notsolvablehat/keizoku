"use client";
import { ChevronRight, CircleCheck, LayoutGrid, ListChecks, Plus, Timer, type PixelIcon } from "@/components/pixel/icons";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BottomSheet } from "./arc/bottom-sheet/bottom-sheet";
import { Button } from "./arc/button/button";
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
 */
export function Dock({ anchors, quotas }: { anchors: number; quotas: number }) {
  const path = usePathname();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  if (FULL_SCREEN.some((p) => path.startsWith(p))) return null;
  const current = TABS.find((t) => path === t.href || path.startsWith(`${t.href}/`))?.href ?? null;
  const go = (href: string) => {
    setAdding(false);
    router.push(href);
  };

  return (
    <>
      <nav
        aria-label="Pages"
        className="fixed bottom-[calc(22px+env(safe-area-inset-bottom))] left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-(--border) bg-(--surface) p-1.5 shadow-(--shadow-floating)"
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
      </nav>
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

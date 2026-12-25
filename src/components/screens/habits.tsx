"use client";
import { ArrowUpDown, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAppState, useMutate } from "@/data/client";
import { useAccountMenu } from "@/data/app-extras";
import { avatarDataUri } from "@/lib/avatar";
import { setTheme, useTheme } from "@/lib/theme";
import { activeHabits, describeDays, ownHabits } from "@/lib/habits";
import { Badge } from "../arc/badge/badge";
import { BottomSheet } from "../arc/bottom-sheet/bottom-sheet";
import { Button } from "../arc/button/button";
import { Card } from "../arc/card/card";
import { ReorderableList, type ReorderableItem } from "../arc/reorderable-list/reorderable-list";
import { UserMenu } from "../arc/user-menu/user-menu";
import { LoadState } from "../app-shell";
import { useToast } from "../toast";
import { formatTime } from "./today";

export function HabitsScreen() {
  const { data, error, refetch } = useAppState();
  const { run } = useMutate();
  const menu = useAccountMenu();
  const theme = useTheme();
  const toast = useToast();
  const router = useRouter();
  // The order sheet works on its own copy (a drag reports every step) and saves once, when it closes.
  const [order, setOrder] = useState<ReorderableItem[] | null>(null);
  if (!data) return <LoadState error={error} retry={() => refetch()} />;
  const habits = activeHabits(data.habits);
  const own = ownHabits(data.habits);
  // Only the person's own habits move; Wake up and Bedtime stay first and last.
  const items: ReorderableItem[] = own.map((h) => ({ id: h.id, title: h.name, detail: h.full ? `${h.full}, or ${h.min.charAt(0).toLowerCase()}${h.min.slice(1)}` : `Minimum: ${h.min}` }));

  const closeOrder = async () => {
    const next = order;
    setOrder(null);
    if (!next || next.every((item, k) => item.id === items[k]?.id)) return;
    const res = await run("reorderHabits", { ids: next.map((i) => i.id) });
    if (!res.ok) toast.fail(res.error);
  };

  return (
    <main className="pt-safe pb-dock flex flex-col gap-4 px-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-(--text-secondary)">{own.length} of 5 habits</p>
          <h1 className="mt-0.5 text-[30px] font-bold tracking-tight">Habits</h1>
        </div>
        <UserMenu
          user={{ name: data.user.name, email: data.user.email, avatarSrc: avatarDataUri(data.user.email) }}
          theme={theme}
          onThemeChange={setTheme}
          align="end"
          items={menu.items}
          onSignOut={menu.onSignOut}
        />
      </div>
      <p className="text-sm leading-normal text-(--text-secondary)">
        In the order Today shows them. Each has a full version for good days and a tiny one for the rest. Wake up and Bedtime are everyone&rsquo;s, and don&rsquo;t count toward your 5.
      </p>

      <>
          <ol className="flex flex-col gap-2.5">
            {habits.map((h) => (
              <li key={h.id}>
                <Card
                  title={h.name}
                  description={h.full ? `${h.full}, or ${h.min.charAt(0).toLowerCase()}${h.min.slice(1)}` : `Minimum: ${h.min}`}
                  meta={describeDays(h.days)}
                  status={h.reminder ? formatTime(h.reminder) : undefined}
                  action={
                    <span className="flex items-center gap-2">
                      {h.fixed && <Badge size="sm" pill>Everyone&apos;s</Badge>}
                      {h.focus && <Badge tone="success" size="sm" pill>Focus</Badge>}
                      <Button variant="secondary" size="sm" onClick={() => router.push(`/habits/edit?id=${h.id}`)}>
                        <Pencil size={14} aria-hidden="true" />Edit
                      </Button>
                    </span>
                  }
                />
              </li>
            ))}
          </ol>
          <div className="flex gap-2">
            <Button variant="secondary" size="lg" className="flex-1" onClick={() => router.push("/habits/new")}>
              <Plus size={18} aria-hidden="true" />Add a habit
            </Button>
            {own.length > 1 && (
              <Button variant="secondary" size="lg" className="flex-1" onClick={() => setOrder(items)}>
                <ArrowUpDown size={18} aria-hidden="true" />Change order
              </Button>
            )}
          </div>
      </>

      <BottomSheet open={order !== null} onOpenChange={(open) => { if (!open) void closeOrder(); }} title="Change order" description="Drag the handles, or use the arrow keys. Today asks for them top to bottom." detents={[0.6, 0.92]}>
        <ReorderableList items={order ?? items} onReorder={setOrder} label="Habit order" />
      </BottomSheet>
    </main>
  );
}

"use client";
import { ArrowUpDown, Check, ChevronRight, Flag, Pencil, Plus } from "@/components/pixel/icons";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useAppState, useMutate } from "@/data/client";
import { useAccountMenu } from "@/data/app-extras";
import { avatarDataUri } from "@/lib/avatar";
import { setTheme, useTheme } from "@/lib/theme";
import { dayDate, formatTime, shortDay } from "@/lib/dates";
import { daysLeft, goalProgress, groupByGoal, habitsOf, isWaiting, openGoals } from "@/lib/goals";
import { activeHabits, describeDays, EVERY_DAY, indexChecks, ownHabits } from "@/lib/habits";
import type { AppState, Habit } from "@/lib/types";
import { BottomSheet } from "../arc/bottom-sheet/bottom-sheet";
import { Button } from "../arc/button/button";
import { EmptyState } from "../arc/empty-state/empty-state";
import { ReorderableList, type ReorderableItem } from "../arc/reorderable-list/reorderable-list";
import SegmentedControl from "../arc/segmented-control/segmented-control";
import { UserMenu } from "../arc/user-menu/user-menu";
import { LoadState } from "../app-shell";
import { GoalVine } from "../goals/goal-vine";
import { NewGoalSheet } from "../goals/goal-sheets";
import { useToast } from "../toast";

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function HabitsScreen() {
  const { data, error, refetch } = useAppState();
  const { run } = useMutate();
  const menu = useAccountMenu();
  const theme = useTheme();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const tab = params.get("tab") === "goals" ? "goals" : "habits";
  const [adding, setAdding] = useState(false);
  // The order sheet works on its own copy (a drag reports every step) and saves once, when it closes.
  const [order, setOrder] = useState<ReorderableItem[] | null>(null);
  if (!data) return <LoadState error={error} retry={() => refetch()} />;
  const { groups, rest } = groupByGoal(activeHabits(data.habits).map((habit) => ({ habit })), data.goals);
  const edit = (id: string) => router.push(`/habits/edit?id=${id}`);
  const own = ownHabits(data.habits);
  // Only the person's own habits move; Wake up and Bedtime stay first and last.
  const items: ReorderableItem[] = own.map((h) => ({ id: h.id, title: h.name, detail: h.full ? `${h.full}, or ${lowerFirst(h.min)}` : `Minimum: ${h.min}` }));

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
      <div className="md:w-80">
      <SegmentedControl
        label="Show"
        fullWidth
        value={tab}
        onValueChange={(v) => router.replace(v === "goals" ? "/habits?tab=goals" : "/habits")}
        options={[{ value: "habits", label: "Habits" }, { value: "goals", label: "Goals" }]}
      />
      </div>

      {tab === "goals" ? (
        <GoalsTab data={data} onAdd={() => setAdding(true)} />
      ) : (
        <>
          <div className="contents md:block md:columns-2 md:gap-10 md:[&>*]:mb-4 md:[&>*]:break-inside-avoid">
          {groups.map(({ goal, items }) => (
            <section key={goal.id} aria-label={goal.name}>
              <button type="button" onClick={() => router.push(`/goals?id=${goal.id}`)} className="flex min-h-11 w-full items-center gap-2.5 rounded-lg text-left active:bg-(--surface-muted)">
                <Flag size={18} className="flex-none" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{goal.name}</span>
                <span className="flex-none text-[13px] text-(--text-secondary)">{daysLeft(goal, data.today)}</span>
                <ChevronRight size={16} className="flex-none text-(--text-muted)" aria-hidden="true" />
              </button>
              <ul className="ml-2 border-l-2 border-(--border) pl-5">{items.map(({ habit }) => <HabitLine key={habit.id} habit={habit} onEdit={edit} />)}</ul>
            </section>
          ))}
          <section aria-label={groups.length ? "No goal" : "Habits"} className={groups.length ? "" : "md:[column-span:all]"}>
            {groups.length > 0 && <h2 className="pt-1 pb-1 text-[16px] font-semibold">No goal</h2>}
            <ul className={groups.length ? "" : "md:grid md:grid-cols-2 md:gap-x-10"}>{rest.map(({ habit }) => <HabitLine key={habit.id} habit={habit} onEdit={edit} />)}</ul>
          </section>
          </div>
          <div className="flex gap-2 md:max-w-md">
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
      )}

      <NewGoalSheet
        open={adding || (tab === "goals" && params.get("new") === "1")}
        onOpenChange={(o) => {
          setAdding(o);
          if (!o && params.get("new")) router.replace("/habits?tab=goals");
        }}
        today={data.today}
        onDone={(id) => {
          setAdding(false);
          router.replace(`/goals?id=${id}&from=goals`);
        }}
      />
      <BottomSheet open={order !== null} onOpenChange={(open) => { if (!open) void closeOrder(); }} title="Change order" description="Drag the handles, or use the arrow keys. Today asks for them top to bottom." detents={[0.6, 0.92]}>
        <ReorderableList items={order ?? items} onReorder={setOrder} label="Habit order" />
      </BottomSheet>
    </main>
  );
}

function HabitLine({ habit: h, onEdit }: { habit: Habit; onEdit: (id: string) => void }) {
  const when = [h.days === EVERY_DAY ? "" : describeDays(h.days), h.reminder ? formatTime(h.reminder) : ""].filter(Boolean).join(" at ");
  return (
    <li className="flex items-center gap-2">
      <span className="min-w-0 flex-1 py-2">
        <span className="block truncate text-[16px] font-semibold">{h.name}</span>
        <span className="block text-[13px] leading-snug text-(--text-secondary)">{h.full ? `${h.full}, or ${lowerFirst(h.min)}` : h.min}</span>
        {when && <span className="block text-[13px] text-(--text-muted)">{when}</span>}
      </span>
      <Button variant="ghost" aria-label={`Edit ${h.name}`} onClick={() => onEdit(h.id)} className="!-mr-3 !size-11 !flex-none !p-0">
        <Pencil size={17} aria-hidden="true" />
      </Button>
    </li>
  );
}

/** Only goals: how each week went and how long is left. Tapping one opens its page. */
function GoalsTab({ data, onAdd }: { data: AppState; onAdd: () => void }) {
  const router = useRouter();
  const idx = useMemo(() => indexChecks(data.checks), [data.checks]);
  const open = openGoals(data.goals);
  const finished = data.goals.filter((g) => g.outcome === "reached").sort((a, b) => (a.closedOn! < b.closedOn! ? 1 : -1));
  return (
    <>
      {open.length === 0 && (
        <EmptyState
          icon={false}
          title="Working towards something?"
          description="Give it a name and a date, then link the habits that get you there. Entirely optional: habits are fine on their own."
          action={<Button variant="accent" size="lg" onClick={onAdd}>Add a goal</Button>}
        />
      )}
      {open.length > 0 && (
        <ul className="flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-4">
          {open.map((g) => {
            const p = goalProgress(g, data.habits, idx, data.today);
            return (
              <li key={g.id}>
                <button type="button" onClick={() => router.push(`/goals?id=${g.id}&from=goals`)} className="flex w-full flex-col gap-3 rounded-2xl border border-(--border) bg-(--surface) p-4 text-left active:bg-(--surface-muted)">
                  <span className="flex w-full items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-[17px] font-semibold">{g.name}</span>
                    <span className="flex-none text-[13px] font-semibold">{daysLeft(g, data.today)}</span>
                  </span>
                  <GoalVine progress={p} height={48} still />
                  <span className="flex w-full justify-between gap-3 text-[13px] text-(--text-secondary)">
                    <span>{p.asked ? `${p.shown} of ${p.asked} ${p.asked === 1 ? "day" : "days"} shown up` : habitsOf(g, data.habits).length ? "Starts with your next tick" : "No habits yet"}</span>
                    <span className="flex-none">{isWaiting(g, data.today) ? "ended" : "until"} {dayDate(g.endsOn, data.today)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {open.length > 0 && <Button variant="secondary" size="lg" className="md:self-start" onClick={onAdd}><Plus size={18} aria-hidden="true" />Add a goal</Button>}
      {finished.length > 0 && (
        <section aria-label="Finished goals" className="flex flex-col gap-1 pt-2">
          <h2 className="text-[13px] font-medium text-(--text-secondary)">Finished</h2>
          <ul className="md:grid md:grid-cols-2 md:gap-x-10">
            {finished.map((g) => (
              <li key={g.id} className="flex min-h-11 items-center gap-3">
                <Check size={18} strokeWidth={2.6} className="flex-none text-(--accent)" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{g.name}</span>
                <span className="flex-none text-[13px] text-(--text-secondary)">{shortDay(g.closedOn!)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

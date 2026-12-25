"use client";
import { ArrowLeft, Pencil, Plus } from "@/components/pixel/icons";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useAppState, useMutate } from "@/data/client";
import { tapCelebrate } from "@/data/feel";
import { dayDate, shortDay } from "@/lib/dates";
import { daysLeft, goalProgress, habitsOf, isWaiting, lengthOf } from "@/lib/goals";
import { countsOn, currentStreak, indexChecks, statusOf } from "@/lib/habits";
import { Button } from "../arc/button/button";
import { EmptyState } from "../arc/empty-state/empty-state";
import { LoadState } from "../app-shell";
import { GoalVine } from "../goals/goal-vine";
import { AddHabitSheet, EditGoalSheet, GoalDateSheet } from "../goals/goal-sheets";
import { GoalWon, type Won } from "../goals/goal-won";
import { useChecklist } from "../habit-checklist";
import { useToast } from "../toast";

const BACK: Record<string, string> = { today: "/today", goals: "/habits?tab=goals" };

/** One goal: how much time is left, how each week went, and today's habits for it. */
export function GoalScreen({ goalId, from }: { goalId?: string | null; from?: string | null }) {
  const { data, error, refetch } = useAppState();
  const { run, undo } = useMutate();
  const toast = useToast();
  const router = useRouter();
  const checklist = useChecklist(data);
  const [sheet, setSheet] = useState<"edit" | "date" | "add" | null>(null);
  const [won, setWon] = useState<(Won & { undo?: string }) | null>(null);
  const goal = data?.goals.find((g) => g.id === goalId);
  const view = useMemo(() => {
    if (!data || !goal) return null;
    const idx = indexChecks(data.checks);
    return { idx, progress: goalProgress(goal, data.habits, idx, data.today), habits: habitsOf(goal, data.habits) };
  }, [data, goal]);

  if (won) {
    const token = won.undo;
    return <GoalWon won={won} onUndo={token ? () => void undo(token).then((r) => (r.ok ? setWon(null) : toast.fail(r.error))) : undefined} />;
  }
  if (!data) return <LoadState error={error} retry={() => refetch()} />;
  const back = BACK[from ?? ""] ?? "/habits";
  if (!goal || !view || goal.outcome) {
    return (
      <main className="pt-safe px-6 pt-32">
        <EmptyState
          title={goal ? "This goal is finished" : "That goal isn\u2019t here any more"}
          description={goal ? "Its habits are still on your list." : "It may have been changed on another device."}
          action={<Button variant="secondary" onClick={() => router.push("/habits?tab=goals")}>Back to goals</Button>}
        />
      </main>
    );
  }
  const { idx, progress, habits } = view;
  const today = data.today;
  const waiting = isWaiting(goal, today);
  const now = habits.filter((h) => countsOn(h, today));
  const resting = habits.filter((h) => !countsOn(h, today));

  const close = async (outcome: "reached" | "dropped") => {
    const res = await run("closeGoal", { id: goal.id, outcome, today });
    if (!res.ok) return toast.fail(res.error);
    const token = res.undo;
    if (outcome === "reached") {
      tapCelebrate();
      // Finished early: say how long it really took.
      setWon({ name: goal.name, length: lengthOf(goal.startedOn, today < goal.endsOn ? today : goal.endsOn).text, shown: progress.shown, undo: token });
    } else {
      router.push("/habits?tab=goals");
      toast.say(`${goal.name} let go. Its habits stay.`, token ? { label: "Undo", run: () => void undo(token) } : undefined);
    }
  };

  return (
    <main className="pt-safe flex min-h-dvh flex-col gap-5 px-5 pb-[calc(28px+env(safe-area-inset-bottom))]">
      <div className="-mx-2 -mb-2 flex items-center justify-between">
        <Button variant="ghost" aria-label="Back" onClick={() => router.push(back)} className="!size-11 !p-0">
          <ArrowLeft size={22} aria-hidden="true" />
        </Button>
        <Button variant="ghost" onClick={() => setSheet("edit")}><Pencil size={16} aria-hidden="true" />Edit</Button>
      </div>

      <div className="contents md:grid md:grid-cols-2 md:items-start md:gap-12">
      <div className="contents md:flex md:flex-col md:gap-5">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[30px] leading-tight font-bold tracking-tight text-balance break-words">{goal.name}</h1>
        <p className="text-[15px] text-(--text-secondary)">
          {waiting ? `Time\u2019s up. It ended on ${dayDate(goal.endsOn, today)}.` : `${daysLeft(goal, today)}, until ${dayDate(goal.endsOn, today)}`}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <GoalVine progress={progress} height={112} />
        <div className="flex justify-between text-[13px] text-(--text-secondary)" aria-hidden="true">
          <span>{shortDay(goal.startedOn)}</span>
          <span className="font-semibold text-(--foreground)">{progress.daily ? "Day" : "Week"} {progress.at} of {progress.count}</span>
          <span>{shortDay(goal.endsOn)}</span>
        </div>
      </div>
      <p className="text-[15px] leading-normal">
        {habits.length === 0 ? null : progress.asked === 0
          ? "Nothing to count yet. Tick a habit below and this starts filling up."
          : <>You showed up on <strong>{progress.shown} of {progress.asked} {progress.asked === 1 ? "day" : "days"}</strong>. {progress.daily ? "Each leaf is a day." : "Each leaf is a week: the bigger it is, the more days you did."}</>}
      </p>

      </div>
      <section aria-label="Habits for this goal" className="flex flex-col gap-2">
        {now.length > 0 && <h2 className="text-[13px] font-medium text-(--text-secondary)">Today, for this goal</h2>}
        {now.length > 0 && (
          <ul className="flex flex-col gap-2">
            {now.map((h) => {
              const streak = currentStreak([h], idx, today);
              return checklist.row({ habit: h, kind: statusOf(idx, h.id, today) }, { aside: streak > 1 ? `${streak}-day streak` : undefined });
            })}
          </ul>
        )}
        {resting.length > 0 && <p className="text-[13px] text-(--text-secondary)">Not today: {resting.map((h) => h.name).join(", ")}</p>}
        {habits.length === 0 && <p className="text-[15px] text-(--text-secondary)">No habits yet. Add the small thing that gets you there.</p>}
        <Button variant="ghost" className="!self-start !-ml-2" onClick={() => setSheet("add")}><Plus size={18} aria-hidden="true" />Add a habit to this goal</Button>
      </section>
      </div>

      <div className="mt-auto flex gap-2 pt-3 md:mt-4 md:max-w-md">
        <Button variant="secondary" size="lg" className="flex-1" onClick={() => setSheet("date")}>Change the date</Button>
        <Button variant="secondary" size="lg" className="flex-1" onClick={() => (waiting ? router.push(`/goals/end?id=${goal.id}`) : void close("reached"))}>
          {waiting ? "Did you get there?" : "I got there"}
        </Button>
      </div>

      {checklist.sheet}
      <EditGoalSheet open={sheet === "edit"} onOpenChange={(o) => setSheet(o ? "edit" : null)} goal={goal} today={today} onDrop={() => close("dropped")} />
      <GoalDateSheet open={sheet === "date"} onOpenChange={(o) => setSheet(o ? "date" : null)} goal={goal} today={today} />
      <AddHabitSheet open={sheet === "add"} onOpenChange={(o) => setSheet(o ? "add" : null)} goal={goal} data={data} onNew={() => router.push(`/habits/new?goal=${goal.id}`)} />
    </main>
  );
}

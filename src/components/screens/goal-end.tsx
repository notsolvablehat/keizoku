"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAppState, useMutate } from "@/data/client";
import { tapCelebrate } from "@/data/feel";
import { shortDay } from "@/lib/dates";
import { endOf, goalProgress, habitsOf, isWaiting, lengthOf, timeUp, type Span } from "@/lib/goals";
import { indexChecks } from "@/lib/habits";
import { Button } from "../arc/button/button";
import { LoadState } from "../app-shell";
import { GoalVine } from "../goals/goal-vine";
import { rememberAsked } from "../goals/goal-question";
import { listNames } from "../goals/goal-sheets";
import { GoalWon, type Won } from "../goals/goal-won";
import { useToast } from "../toast";

const EXTRA: (Span & { label: string })[] = [
  { count: 2, unit: "weeks", label: "2 weeks" },
  { count: 1, unit: "months", label: "1 month" },
  { count: 3, unit: "months", label: "3 months" },
];

/** The morning after a goal's last day: "Did you get there?" Opens by itself once, then from the card on Today or the reminder. */
export function GoalEndScreen({ goalId }: { goalId?: string | null }) {
  const { data, error, refetch, isPlaceholderData } = useAppState();
  const { run, undo, pending } = useMutate();
  const toast = useToast();
  const router = useRouter();
  const [more, setMore] = useState(false);
  const [won, setWon] = useState<(Won & { undo?: string }) | null>(null);
  const goal = data?.goals.find((g) => g.id === goalId);
  const waiting = !!data && !!goal && isWaiting(goal, data.today);
  const progress = useMemo(() => (data && goal ? goalProgress(goal, data.habits, indexChecks(data.checks), data.today) : null), [data, goal]);

  useEffect(() => {
    if (waiting) rememberAsked(goal.id, goal.endsOn);
  }, [waiting, goal]);
  // Answered already (here or on another device), or an old reminder: nothing to ask.
  const nothing = !!data && !isPlaceholderData && !waiting && !won && !pending;
  useEffect(() => {
    if (nothing) router.replace("/today");
  }, [nothing, router]);

  if (won) {
    const token = won.undo;
    return <GoalWon won={won} onUndo={token ? () => void undo(token).then((r) => (r.ok ? setWon(null) : toast.fail(r.error))) : undefined} />;
  }
  if (!data || !goal || !progress || !waiting) return <LoadState error={error} retry={() => refetch()} />;
  const today = data.today;
  const habits = habitsOf(goal, data.habits);

  const close = async (outcome: "reached" | "dropped") => {
    if (outcome === "reached") {
      tapCelebrate();
      setWon({ name: goal.name, length: lengthOf(goal.startedOn, goal.endsOn).text, shown: progress.shown });
    }
    const res = await run("closeGoal", { id: goal.id, outcome, today });
    if (!res.ok) {
      setWon(null);
      return toast.fail(res.error);
    }
    const token = res.undo;
    if (outcome === "reached") return setWon((w) => w && { ...w, undo: token });
    toast.say(`${goal.name} let go. Its habits stay.`, token ? { label: "Undo", run: () => void undo(token) } : undefined);
  };
  const extend = async (span: Span) => {
    const endsOn = endOf(today, span);
    const res = await run("saveGoal", { id: goal.id, name: goal.name, endsOn, today });
    if (!res.ok) return toast.fail(res.error);
    toast.say(`${goal.name} goes on until ${shortDay(endsOn)}`);
  };

  return (
    <main className="pt-safe flex min-h-dvh flex-col gap-6 px-5 md:mx-auto md:min-h-0 md:max-w-xl md:pt-12 pb-[calc(28px+env(safe-area-inset-bottom))]">
      <Button variant="ghost" className="!-mr-2 !self-end" onClick={() => router.replace("/today")}>Decide later</Button>
      <div className="flex flex-col gap-2">
        <p className="text-[15px] text-(--text-secondary)">{timeUp(goal)}</p>
        <h1 className="text-[34px] leading-[1.12] font-bold tracking-tight text-balance break-words">
          {goal.name}.<br />Did you get there?
        </h1>
      </div>
      <div className="flex flex-col gap-2.5">
        <GoalVine progress={progress} height={96} />
        <p className="text-[15px] leading-normal text-(--text-secondary)">
          {progress.asked > 0 && <>You showed up on {progress.shown} of {progress.asked} {progress.asked === 1 ? "day" : "days"}. That part is yours either way.</>}
        </p>
      </div>
      <div className="mt-auto flex flex-col gap-2.5">
        <Button variant="accent" size="lg" disabled={pending} onClick={() => void close("reached")}>I got there</Button>
        {more ? (
          <div className="flex flex-col gap-2.5 rounded-2xl border border-(--border) bg-(--surface) p-3.5">
            <span className="text-[15px] font-semibold">How much more?</span>
            <div className="grid grid-cols-3 gap-2">
              {EXTRA.map((x) => (
                <button key={x.label} type="button" disabled={pending} onClick={() => void extend(x)} className="flex min-h-14 flex-col items-center justify-center rounded-xl border border-(--border-strong) text-[15px] font-semibold active:bg-(--surface-muted)">
                  {x.label}
                  <span className="text-xs font-normal text-(--text-secondary)">to {shortDay(endOf(today, x))}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <Button variant="secondary" size="lg" onClick={() => setMore(true)}>Not yet, give it more time</Button>
        )}
        <Button variant="ghost" size="lg" disabled={pending} onClick={() => void close("dropped")}>Let this one go</Button>
        {habits.length > 0 && (
          <p className="text-center text-[13px] text-(--text-secondary)">
            {listNames(habits)} {habits.length === 1 ? "stays" : "stay"} on your list whatever you pick.
          </p>
        )}
      </div>
    </main>
  );
}

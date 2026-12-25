"use client";
import { ChevronRight, Flag } from "@/components/pixel/icons";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAppState, useMutate } from "@/data/client";
import { tapCelebrate } from "@/data/feel";
import { headlineFor } from "@/lib/copy";
import { longDay, monthKey } from "@/lib/dates";
import { indexChecks, missedYesterday, ownHabits, todayList } from "@/lib/habits";
import { formatMinutes, poolForMonth } from "@/lib/quota";
import { daysLeft, groupByGoal, isWaiting, openGoals, timeUp } from "@/lib/goals";
import { Alert } from "../arc/alert/alert";
import { Button } from "../arc/button/button";
import { EmptyState } from "../arc/empty-state/empty-state";
import { LoadState } from "../app-shell";
import { DayGarden } from "../day-garden";
import { HelpTip } from "../help-tip";
import { PixelArt } from "@/components/pixel/art";
import { useChecklist } from "../habit-checklist";

export function TodayScreen() {
  const { data, error, refetch } = useAppState();
  const { run } = useMutate();
  const router = useRouter();
  const [seed] = useState(() => Math.random());
  const [party, setParty] = useState(0);
  const checklist = useChecklist(data);

  const view = useMemo(() => {
    if (!data) return null;
    const idx = indexChecks(data.checks);
    const list = todayList(data.habits, idx, data.today);
    return {
      list,
      done: list.filter((r) => r.kind === "full" || r.kind === "min").length,
      total: list.length,
      left: list.filter((r) => r.kind === null).length,
      missed: missedYesterday(data.habits, idx, data.today),
      floor: data.floorDays.includes(data.today),
    };
  }, [data]);

  // Confetti only when the last habit gets done, not when opening an already-finished day.
  const prevDone = useRef<number | null>(null);
  useEffect(() => {
    if (!view) return;
    if (prevDone.current !== null && prevDone.current < view.total && view.done === view.total && view.total > 0) {
      setParty((p) => p + 1);
      tapCelebrate();
    }
    prevDone.current = view.done;
  }, [view]);

  if (!data || !view) return <LoadState error={error} retry={() => refetch()} />;
  const { list, done, total, left, missed, floor } = view;
  const today = data.today;

  if (data.habits.every((h) => h.archivedOn)) {
    return (
      <main className="pt-safe pb-dock flex flex-col items-center gap-2 px-6">
        <PixelArt name="empty" loop className="mt-10 size-52" />
        <EmptyState
          icon={false}
          title="Add your first habit."
          description="Pick one thing you want to keep doing, and the smallest version of it you could do on your worst day."
          action={<Button variant="accent" size="lg" onClick={() => router.push("/habits/new")}>Add a habit</Button>}
        />
      </main>
    );
  }

  const quota = data.quotas[0];
  const { groups, rest } = groupByGoal(list, data.goals);
  const waiting = openGoals(data.goals).filter((g) => isWaiting(g, today));
  return (
    <main className="pt-safe pb-dock relative flex flex-col gap-4 px-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => router.push("/week")}
          className="-m-1 flex items-center gap-1 rounded-lg p-1 text-[13px] font-medium text-(--text-secondary)"
          aria-label={`${longDay(today)}. See this week`}
        >
          {longDay(today)}
          <span className="rounded-full border border-(--border) px-2 py-0.5 text-[11px] text-(--foreground)">Week</span>
        </button>
        <span className="flex items-center gap-0.5">
          <HelpTip title="Life happened?" label="What does Life happened do?">
            Sick, travelling, a long day? Make today an easy day: it only asks for each habit&apos;s tiny version, and doing
            those keeps your streak. Tap again to undo.
          </HelpTip>
          <Button
            size="sm"
            variant={floor ? "primary" : "secondary"}
            aria-pressed={floor}
            onClick={() => run("setFloorDay", { date: today, on: !floor })}
          >
            {floor ? "Undo easy day" : "Life happened?"}
          </Button>
        </span>
      </div>

      {/* A plain heading: headlines run to two lines on phones, and uiarc's TextMorph is single-line only. */}
      <h1 className="text-[28px] leading-tight font-bold tracking-tight text-balance">{headlineFor(done, total, seed, floor)}</h1>

      {total > 0 && <DayGarden plants={list.map((r) => ({ id: r.habit.id, kind: r.kind }))} easy={floor} />}

      {missed && left > 0 && (
        <Alert tone="warning" title="You missed yesterday.">
          Don&apos;t miss twice. Even the tiny versions save the chain.
        </Alert>
      )}

      {waiting.map((g) => (
        <button
          key={g.id}
          type="button"
          onClick={() => router.push(`/goals/end?id=${g.id}`)}
          className="flex min-h-[68px] items-center gap-3 rounded-2xl bg-(--foreground) px-3.5 py-3 text-left text-(--background)"
        >
          <Flag size={20} className="flex-none" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{g.name}: did you get there?</span>
            <span className="block text-[13px] opacity-75">{timeUp(g)}. Tap to answer.</span>
          </span>
          <ChevronRight size={18} className="flex-none" aria-hidden="true" />
        </button>
      ))}

      <div className="contents md:block md:columns-2 md:gap-4 md:[&>*]:mb-4 md:[&>*]:break-inside-avoid">
      {/* One card per goal, nearest date first, then everything without an end date. No goals: one plain list. */}
      {groups.map(({ goal, items }) => (
        <section key={goal.id} aria-label={goal.name} className="overflow-hidden rounded-2xl border border-(--border) bg-(--surface)">
          <button
            type="button"
            onClick={() => router.push(`/goals?id=${goal.id}&from=today`)}
            className="flex min-h-12 w-full items-center gap-2.5 px-4 text-left active:bg-(--surface-muted)"
          >
            <Flag size={16} className="flex-none" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{goal.name}</span>
            <span className="flex-none text-[13px] text-(--text-secondary)">{daysLeft(goal, today)}</span>
          </button>
          <ul>{items.map((r) => checklist.row(r, { inCard: true }))}</ul>
        </section>
      ))}
      {groups.length > 0 && rest.length > 0 && (
        <section aria-label="Every day" className="overflow-hidden rounded-2xl border border-(--border) bg-(--surface)">
          <div className="flex min-h-12 items-center justify-between gap-3 px-4">
            <span className="text-[15px] font-semibold">Every day</span>
            <span className="text-[13px] text-(--text-secondary)">No end date</span>
          </div>
          <ul>{rest.map((r) => checklist.row(r, { inCard: true }))}</ul>
        </section>
      )}
      {groups.length === 0 && list.length > 0 && (
        <ul className="flex flex-col gap-2 md:grid md:grid-cols-2 md:[column-span:all]" aria-label="Today's habits">
          {list.map((r) => checklist.row(r))}
        </ul>
      )}
      </div>

      {total > 0 && done === total ? (
        <Alert tone="success" title="All done.">
          Every habit done today. Phone down, lights off. Tomorrow starts tonight.
        </Alert>
      ) : total > 0 && left === 0 ? (
        <Alert tone="info" title="That's today.">
          {done} of {total} done. A miss is fine; two in a row isn&rsquo;t. Tomorrow, get the missed ones in, even the tiny version.
        </Alert>
      ) : null}

      {ownHabits(data.habits).length === 0 && (
        <Button variant="accent" size="lg" onClick={() => router.push("/habits/new")}>
          Add your first habit
        </Button>
      )}

      {quota && (
        <Button variant="secondary" onClick={() => router.push("/quotas")} className="!justify-between row-button">
          <span className="flex w-full items-center justify-between">
            <span>{quota.app}: {formatMinutes(poolForMonth(quota, data.borrows, monthKey(today)))} this month</span>
            <ChevronRight size={16} className="text-(--text-muted)" aria-hidden="true" />
          </span>
        </Button>
      )}

      {checklist.sheet}

      {party > 0 && (
        <PixelArt
          key={party}
          name="confetti"
          className="pointer-events-none fixed inset-x-0 top-10 z-20 mx-auto aspect-square w-full max-w-md"
          onComplete={() => setParty(0)}
        />
      )}
    </main>
  );
}

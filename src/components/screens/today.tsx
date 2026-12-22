"use client";
import { ChevronRight, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAppState, useMutate } from "@/data/client";
import { tapCelebrate } from "@/data/feel";
import { headlineFor } from "@/lib/copy";
import { longDay, monthKey } from "@/lib/dates";
import { indexChecks, missedYesterday, nextUp, ownHabits, todayList } from "@/lib/habits";
import { formatMinutes, poolForMonth } from "@/lib/quota";
import type { CheckKind, Habit } from "@/lib/types";
import { Alert } from "../arc/alert/alert";
import { Badge } from "../arc/badge/badge";
import { Button } from "../arc/button/button";
import { Card } from "../arc/card/card";
import { EmptyState } from "../arc/empty-state/empty-state";
import { Gauge } from "../arc/gauge/gauge";
import { LoadState } from "../app-shell";
import { HelpTip } from "../help-tip";
import { Lottie } from "../lottie";
import { useToast } from "../toast";

export const formatTime = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

export function TodayScreen() {
  const { data, error, refetch } = useAppState();
  const { run } = useMutate();
  const toast = useToast();
  const router = useRouter();
  const [seed] = useState(() => Math.random());
  const [party, setParty] = useState(0);

  const view = useMemo(() => {
    if (!data) return null;
    const idx = indexChecks(data.checks);
    const list = todayList(data.habits, idx, data.today);
    return {
      list,
      done: list.filter((r) => r.kind === "full" || r.kind === "min").length,
      total: list.length,
      next: nextUp(data.habits, idx, data.today),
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
  const { list, done, total, next, missed, floor } = view;
  const today = data.today;

  const mark = async (h: Habit, kind: CheckKind) => {
    const res = await run("checkIn", { habitId: h.id, date: today, kind });
    if (!res.ok) return toast.fail(res.error);
    toast.say(kind === "full" ? `${h.name} done` : kind === "min" ? `Minimum done for ${h.name}` : `${h.name} marked as missed. Tomorrow counts.`, {
      label: "Undo",
      run: () => void run("undoCheckIn", { habitId: h.id, date: today }),
    });
  };
  if (data.habits.every((h) => h.archivedOn)) {
    return (
      <main className="pt-safe pb-dock flex flex-col items-center gap-2 px-6">
        <Lottie name="empty-habits" loop className="mt-10 size-52" />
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

      {missed && next && (
        <Alert tone="warning" title="You missed yesterday.">
          {/* uiarc's Alert wraps its content in a <p>: inline elements only. */}
          <span className="flex flex-col gap-2.5">
            <span>Don&apos;t miss twice. One minimum saves the chain.</span>
            <Button variant="primary" onClick={() => mark(next, "min")} className="self-start">
              Do {next.name}&apos;s minimum now
            </Button>
          </span>
        </Alert>
      )}

      {/* A plain heading: headlines run to two lines on phones, and uiarc's TextMorph is single-line only. */}
      <h1 className="text-[28px] leading-tight font-bold tracking-tight text-balance">{headlineFor(done, total, seed, floor)}</h1>

      <div className="flex flex-col items-center gap-1">
        <Gauge
          value={done}
          max={Math.max(total, 1)}
          label="Habits done today"
          tone={floor ? "warning" : "accent"}
          size={196}
          hideCaption
          readout={<span className="text-5xl font-bold">{done}<span className="text-(--text-muted)">/{total}</span></span>}
        />
        <span className="-mt-4 text-[13px] text-(--text-secondary)">{floor ? "easy day" : "done today"}</span>
      </div>

      {next ? (
        <Card
          title={next.name}
          description={floor || !next.full ? `Minimum: ${next.min}` : `${next.full}, or ${next.min.charAt(0).toLowerCase()}${next.min.slice(1)}`}
          meta={<span className="font-semibold tracking-[0.06em] text-(--accent) uppercase">Next up</span>}
          status={next.reminder ? formatTime(next.reminder) : "Anytime"}
          aria-label="Next up"
        >
          <div className="mt-3 flex flex-col gap-2">
            <div className="flex gap-2">
              {!floor && next.full && (
                <Button variant="accent" size="lg" className="flex-1" onClick={() => mark(next, "full")}>Done</Button>
              )}
              <Button
                variant={!floor && next.full ? "secondary" : "accent"}
                size="lg"
                className="flex-1"
                onClick={() => mark(next, "min")}
              >
                Did the minimum
              </Button>
            </div>
            <Button variant="ghost" size="sm" onClick={() => mark(next, "missed")} className="self-center !text-(--text-muted)">
              I didn&rsquo;t do it today
            </Button>
            {next.focus && !floor && (
              <Button variant="ghost" onClick={() => router.push(`/focus?habit=${next.id}`)}>
                <Play size={16} className="text-(--accent)" aria-hidden="true" />
                Start a 25-min focus
              </Button>
            )}
          </div>
        </Card>
      ) : total > 0 && done === total ? (
        <Alert tone="success" title="All done.">
          Every habit done today. Phone down, lights off. Tomorrow starts tonight.
        </Alert>
      ) : total > 0 ? (
        <Alert tone="info" title="That's today.">
          {done} of {total} done. A miss is fine; two in a row isn&rsquo;t. Tomorrow, get the missed ones in, even the tiny version.
        </Alert>
      ) : null}

      {list.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="text-[13px] text-(--text-secondary)">Today so far</div>
          <div className="flex flex-wrap gap-2">
            {list.every((r) => !r.kind) && <Badge pill>Nothing yet</Badge>}
            {list.filter((r) => r.kind).map(({ habit, kind }) => (
              <Badge key={habit.id} pill size="lg" tone={kind === "full" ? "success" : "neutral"} className={kind === "missed" ? "line-through opacity-60" : undefined}>
                {habit.name}{kind === "min" ? " (minimum)" : kind === "missed" ? " (missed)" : ""}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {ownHabits(data.habits).length === 0 && (
        <Button variant="accent" size="lg" onClick={() => router.push("/habits/new")}>
          Add your first habit
        </Button>
      )}

      {quota && (
        <Button variant="secondary" onClick={() => router.push("/quotas")} className="!justify-between [&>span]:!w-full">
          <span className="flex w-full items-center justify-between">
            <span>{quota.app}: {formatMinutes(poolForMonth(quota, data.borrows, monthKey(today)))} this month</span>
            <ChevronRight size={16} className="text-(--text-muted)" aria-hidden="true" />
          </span>
        </Button>
      )}

      {party > 0 && (
        <Lottie
          key={party}
          name="all-done-confetti"
          className="pointer-events-none fixed inset-x-0 top-10 z-20 mx-auto aspect-square w-full max-w-md"
          onComplete={() => setParty(0)}
        />
      )}
    </main>
  );
}

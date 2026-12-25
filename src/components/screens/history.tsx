"use client";
import { Check, X } from "@/components/pixel/icons";
import { useMemo } from "react";
import { useAppState } from "@/data/client";
import { addDays, monthLong, shortDay } from "@/lib/dates";
import {
  activeHabits, bestStreak, currentStreak, habitTally, heatmap, HISTORY_DAYS, indexChecks, lastWeek,
  neverMissedTwiceSince, nextMilestone, weekdayLetter,
} from "@/lib/habits";
import { ActivityHeatmap } from "../arc/activity-heatmap/activity-heatmap";
import { AnimatedCounter } from "../arc/animated-counter/animated-counter";
import { Card } from "../arc/card/card";
import { Progress } from "../arc/progress/progress";
import { LoadState } from "../app-shell";
import { PixelArt } from "@/components/pixel/art";

export function HistoryScreen() {
  const { data, error, refetch } = useAppState();

  const view = useMemo(() => {
    if (!data) return null;
    const idx = indexChecks(data.checks);
    const from = addDays(data.today, -HISTORY_DAYS);
    const streak = currentStreak(data.habits, idx, data.today);
    const cells = heatmap(data.habits, idx, data.today, 16).filter((c) => !c.future);
    const anchors = Math.max(1, activeHabits(data.habits).length);
    return {
      streak,
      best: Math.max(streak, bestStreak(data.habits, idx, from, data.today)),
      since: neverMissedTwiceSince(data.habits, idx, from, data.today),
      week: lastWeek(data.habits, idx, data.today),
      days: cells.map((c) => ({ date: c.date, count: c.done })),
      // uiarc levels are upper bounds: brightest square = every habit done, the steps below split the rest.
      thresholds: [Math.floor((anchors - 1) / 3), Math.floor(((anchors - 1) * 2) / 3), anchors - 1] as [number, number, number],
      tallies: activeHabits(data.habits).map((h) => ({ habit: h, ...habitTally(h, idx, data.today) })),
    };
  }, [data]);

  if (!data || !view) return <LoadState error={error} retry={() => refetch()} />;
  const { streak, best, since, week, days, thresholds, tallies } = view;
  const goal = nextMilestone(streak);

  return (
    <main className="pt-safe pb-dock flex flex-col gap-4 px-5">
      <div>
        <p className="text-[13px] font-medium text-(--text-secondary)">{monthLong(data.today)}</p>
        <h1 className="mt-0.5 text-[30px] font-bold tracking-tight">History</h1>
      </div>

      <div className="contents md:grid md:grid-cols-2 md:items-start md:gap-4">
      <Card
        title="Current streak"
        description={`Best: ${best} ${best === 1 ? "day" : "days"}${since ? `. Never missed twice since ${shortDay(since)}` : ""}`}
        media={
          <div className="flex items-center justify-center gap-3 py-3">
            <PixelArt name="flame" loop className={`size-16 ${streak === 0 ? "opacity-30 grayscale" : ""}`} />
            <span className="flex items-baseline gap-2 text-5xl font-bold tracking-tight">
              <AnimatedCounter value={streak} />
              <span className="text-lg font-medium text-(--text-secondary)">{streak === 1 ? "day" : "days"}</span>
            </span>
          </div>
        }
        aria-label="Streak"
      >
        <div className="mt-3 flex flex-col gap-4">
          <div className="grid grid-cols-7 gap-1.5">
            {week.map((d) => {
              const on = d.kept === true;
              const miss = d.kept === false && !d.today;
              return (
                <div key={d.date} className="flex flex-col items-center gap-1">
                  <span
                    className={`grid size-[34px] place-items-center rounded-full border-2 ${
                      d.today
                        ? on ? "border-(--accent) bg-(--accent) text-(--accent-foreground)" : "border-(--accent) text-(--accent)"
                        : on ? "border-transparent bg-(--accent-subtle) text-(--accent)" : "border-(--border-strong) text-(--text-muted)"
                    }`}
                    aria-label={`${shortDay(d.date)}: ${d.kept === null ? "nothing asked" : on ? "kept" : d.today ? "in progress" : "missed"}`}
                  >
                    {miss ? <X size={14} strokeWidth={2.4} /> : on ? <Check size={14} strokeWidth={2.6} /> : null}
                  </span>
                  <span className={`text-[11px] font-semibold ${d.today ? "text-(--foreground)" : "text-(--text-secondary)"}`}>
                    {d.today ? "Today" : weekdayLetter(d.date)}
                  </span>
                </div>
              );
            })}
          </div>
          <Progress
            value={streak}
            max={goal}
            label={`${goal - streak} more ${goal - streak === 1 ? "day" : "days"} to a ${goal}-day badge`}
            showValue
          />
        </div>
      </Card>

      <div className="rounded-(--radius-panel) border border-(--border) bg-(--surface) p-4">
      <ActivityHeatmap
        days={days}
        label="Habits done"
        period="Last 16 weeks"
        unit={{ one: "habit done", other: "habits done" }}
        thresholds={thresholds}
        weekStartsOn={1}
        locale="en-GB"
      />
      </div>
      </div>

      {tallies.length > 0 && (
        <section aria-label="By habit" className="flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-x-10 md:gap-y-4">
          <div className="text-[13px] text-(--text-secondary) md:col-span-2">By habit, last 30 days</div>
          {tallies.map(({ habit, done, asked }) => (
            <Progress key={habit.id} value={done} max={Math.max(asked, 1)} label={`${habit.name}: ${done} of ${asked}`} />
          ))}
        </section>
      )}
    </main>
  );
}

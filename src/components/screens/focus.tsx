"use client";
import { ArrowLeft } from "@/components/pixel/icons";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAppState, useMutate } from "@/data/client";
import { FOCUS_QUIPS } from "@/lib/copy";
import type { Habit } from "@/lib/types";
import { Badge } from "../arc/badge/badge";
import { Button } from "../arc/button/button";
import { EmptyState } from "../arc/empty-state/empty-state";
import { Progress } from "../arc/progress/progress";
import { LoadState } from "../app-shell";
import { PixelArt } from "@/components/pixel/art";
import { useHour } from "../day-garden";
import { PixelScene } from "../pixel/scene";
import { gardenScene, skyAt } from "../pixel/scenes";
import { useToast } from "../toast";

const LENGTH = 25 * 60; // seconds
const STORE = "keizoku-focus";
const plot = gardenScene({ n: 1, reach: 0.84 });

/** The running session lives in localStorage, so a reload or a locked phone doesn't lose it. */
type Run = { habitId: string; startedAt: number; pausedAt: number | null; pausedMs: number; logged: boolean };

const load = (): Run | null => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "null");
  } catch {
    return null;
  }
};
const save = (r: Run | null) => (r ? localStorage.setItem(STORE, JSON.stringify(r)) : localStorage.removeItem(STORE));
const elapsedOf = (r: Run, now: number) => Math.min(LENGTH, Math.floor(((r.pausedAt ?? now) - r.startedAt - r.pausedMs) / 1000));

export function FocusScreen() {
  const { data, error, refetch } = useAppState();
  const params = useSearchParams();
  const router = useRouter();
  if (!data) return <LoadState error={error} retry={() => refetch()} />;
  const habit = data.habits.find((h) => h.id === params.get("habit") && !h.archivedOn);
  if (!habit) {
    return (
      <main className="pt-safe px-6 pt-32">
        <EmptyState
          title="No habit picked"
          description="Start a focus session from a habit with the focus timer on Today."
          action={<Button variant="secondary" onClick={() => router.push("/today")}>Back to today</Button>}
        />
      </main>
    );
  }
  const minutesToday = data.focus.filter((f) => f.habitId === habit.id && f.date === data.today).reduce((s, f) => s + f.minutes, 0);
  return <Focus key={habit.id} habit={habit} today={data.today} minutesToday={minutesToday} />;
}

function Focus({ habit, today, minutesToday }: { habit: Habit; today: string; minutesToday: number }) {
  const router = useRouter();
  const toast = useToast();
  const { run } = useMutate();
  // Resume this habit's session, or start a new one. (Only ever rendered in the browser: the screen
  // waits for the client-side data load first.)
  const [session, setSession] = useState<Run | null>(() => {
    const saved = load();
    return saved && saved.habitId === habit.id ? saved : { habitId: habit.id, startedAt: Date.now(), pausedAt: null, pausedMs: 0, logged: false };
  });
  const [now, setNow] = useState(() => Date.now());
  const logging = useRef(false);
  const hour = useHour();

  useEffect(() => {
    if (session && load()?.habitId !== habit.id) save(session);
  }, [session, habit.id]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const elapsed = session ? elapsedOf(session, now) : 0;
  const done = elapsed >= LENGTH;
  const paused = !!session?.pausedAt;

  // Log the finished 25 minutes once.
  useEffect(() => {
    if (!session || !done || session.logged || logging.current) return;
    logging.current = true;
    void run("logFocus", { habitId: habit.id, date: today, minutes: 25 }).then((res) => {
      logging.current = false;
      if (!res.ok) return toast.fail(res.error);
      const r = { ...session, logged: true };
      save(r);
      setSession(r);
    });
  }, [done, session, habit.id, today, run, toast]);

  const update = (r: Run | null) => {
    save(r);
    setSession(r);
  };
  const togglePause = () => {
    if (!session) return;
    const t = Date.now();
    update(paused ? { ...session, pausedMs: session.pausedMs + (t - (session.pausedAt ?? t)), pausedAt: null } : { ...session, pausedAt: t });
  };
  const endEarly = async () => {
    const mins = Math.floor(elapsed / 60);
    update(null);
    if (mins >= 1) await run("logFocus", { habitId: habit.id, date: today, minutes: mins });
    toast.say(mins >= 1 ? `${mins} min of ${habit.name} saved` : "Session ended");
    router.push("/today");
  };
  const finish = async (kind: "full" | "min" | null, next: string) => {
    update(null);
    if (kind) {
      const res = await run("checkIn", { habitId: habit.id, date: today, kind });
      if (res.ok) toast.say(kind === "full" ? `${habit.name} done` : `Minimum done for ${habit.name}`);
      else toast.fail(res.error);
    }
    router.push(next);
  };
  const again = () => update({ habitId: habit.id, startedAt: Date.now(), pausedAt: null, pausedMs: 0, logged: false });

  const left = LENGTH - elapsed;
  const loggedToday = minutesToday + (done && !session?.logged ? 25 : 0);
  const target = 60;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  return (
    <main className="pt-safe flex min-h-dvh flex-col pb-[calc(28px+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between px-3 pb-1">
        <Button variant="ghost" aria-label="Back to today" onClick={() => router.push("/today")} className="!size-11 !p-0">
          <ArrowLeft size={22} aria-hidden="true" />
        </Button>
        <span className="text-[15px] font-semibold text-(--text-secondary)">Focusing on <span className="text-(--foreground)">{habit.name}</span></span>
        <span className="w-11" />
      </div>
      <div className="flex flex-1 flex-col items-center gap-5 px-6 pt-4 md:grid md:flex-none md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:gap-12 md:pt-10">
        {done ? (
          <PixelArt name="bloom" className="size-56 md:mx-auto md:size-96" label="A sprout grows" />
        ) : (
            <div className="relative -mx-6 h-[230px] w-[calc(100%+48px)] overflow-hidden md:mx-0 md:h-[440px] md:w-full md:rounded-2xl" role="img" aria-label="A plant that grows until the session ends">
              <PixelScene make={plot} to={{ ...skyAt(hour), rain: paused ? 1 : 0, joy: 0, g0: 0.08 + 0.92 * (elapsed / LENGTH) }} from={{ g0: 0 }} />
            </div>
        )}
        <div className="contents md:flex md:flex-col md:items-center md:gap-6">
          <Badge pill className="order-first" size="lg" tone={done ? "success" : "neutral"}>{done ? "Session complete" : paused ? "Paused" : "25-minute session"}</Badge>
          {!done && (
            <span className="flex flex-col items-center gap-1" role="timer" aria-label={`${Math.floor(left / 60)} minutes ${left % 60} seconds left`}>
              <span className="text-6xl font-bold tracking-tighter tabular-nums">{clock}</span>
              <span className="text-sm text-(--text-secondary)">left of 25:00</span>
            </span>
          )}
        <div className="w-full">
          <Progress
            value={Math.min(loggedToday, target)}
            max={target}
            label={`${habit.name}: ${loggedToday} min today`}
          />
        </div>
        <p className="max-w-[300px] text-center text-[15px] leading-normal text-(--text-secondary)">
          {done ? FOCUS_QUIPS.done : paused ? FOCUS_QUIPS.paused : FOCUS_QUIPS.running}
        </p>
        <div className="mt-auto flex w-full flex-col gap-2">
          {done ? (
            <>
              <Button variant="accent" size="lg" onClick={() => finish(habit.full ? "full" : "min", "/today")}>Mark {habit.name} done</Button>
              <div className="flex gap-2">
                <Button variant="secondary" size="lg" className="flex-1" onClick={again}>Another session</Button>
                <Button variant="secondary" size="lg" className="flex-1" onClick={() => finish("min", "/today")}>Just the minimum</Button>
              </div>
            </>
          ) : (
            <>
              <Button variant="accent" size="lg" onClick={togglePause}>{paused ? "Resume" : "Pause"}</Button>
              <Button variant="secondary" size="lg" onClick={endEarly}>End early and keep {Math.floor(elapsed / 60)} min</Button>
            </>
          )}
        </div>
        </div>
      </div>
    </main>
  );
}

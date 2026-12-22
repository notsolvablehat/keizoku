import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { STATE_KEY, useAppState } from "@/data/client";
import { currentStreak, dayProgress, indexChecks } from "@/lib/habits";
import { tapTick } from "./haptics";

/**
 * Pull down from the top of a page to refresh. Keizoku's sprout grows out of the soil as you pull (stem,
 * then the chalk leaf, then the lime one), a line of text shows under it, and letting go past the mark
 * sways it while the data reloads. A small tick when it's far enough.
 *
 * With an account it won't fetch again within a minute of the last fetch (the line still shows), to spare
 * the server; phone mode only re-reads the phone's own database, so it always refreshes.
 */

const LINE = 76; // px of (damped) pull that counts as "refresh"
const MIN_GAP_MS = 60_000;

const GENERAL = [
  "Small steps still count.",
  "Drink some water. That's a habit too.",
  "Minimum days keep the chain alive.",
  "Showing up beats showing off.",
  "Don't miss twice.",
  "Two pages is still reading.",
  "One push-up is still a workout.",
  "Bad day? Do the small version.",
  "継続は力なり: persistence is power.",
  "Habits grow like sprouts: slowly, then all at once.",
  "Future you is watching. Kindly.",
];

type Data = ReturnType<typeof useAppState>["data"];

/** Kind lines from the person's own day, when they apply. */
function personal(data: Data): string[] {
  if (!data) return [];
  const idx = indexChecks(data.checks);
  const p = dayProgress(data.habits, idx, data.today);
  const streak = currentStreak(data.habits, idx, data.today);
  const out: string[] = [];
  if (streak >= 3) out.push(`${streak} days in a row. Keep it rolling.`);
  if (p.total > 0 && p.done === p.total) out.push("All done today. Go enjoy the evening.");
  else if (p.total > 0 && p.done > 0) out.push(`${p.total - p.done} to go today. You've got this.`);
  if (p.total > 0 && p.done === 0 && new Date().getHours() >= 18) out.push("Evening already? One minimum is enough.");
  return out;
}

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

export function PullToRefresh({ local }: { local: boolean }) {
  const qc = useQueryClient();
  const { data } = useAppState();
  const [pull, setPull] = useState(0);
  const [phase, setPhase] = useState<"idle" | "pulling" | "refreshing" | "resting">("idle");
  const [line, setLine] = useState("");
  const start = useRef<number | null>(null);
  const pulled = useRef(0);
  const ticked = useRef(false);
  const mine = useRef<string[]>([]);

  useEffect(() => {
    mine.current = personal(data);
  }, [data]);

  useEffect(() => {
    const down = (e: TouchEvent) => {
      // Only from the very top, and not while a dialog or sheet is open.
      const ok = window.scrollY <= 0 && !document.querySelector('[role="dialog"]');
      start.current = ok ? e.touches[0].clientY : null;
      ticked.current = false;
      if (ok) setLine(mine.current.length && Math.random() < 0.5 ? pick(mine.current) : pick(GENERAL));
    };
    const move = (e: TouchEvent) => {
      if (start.current == null) return;
      const dy = e.touches[0].clientY - start.current;
      pulled.current = dy > 0 ? Math.min(dy * 0.5, LINE * 1.35) : 0;
      if (pulled.current >= LINE && !ticked.current) {
        ticked.current = true;
        tapTick();
      } else if (pulled.current < LINE) ticked.current = false;
      setPull(pulled.current);
      setPhase(pulled.current > 0 ? "pulling" : "idle");
    };
    const up = async () => {
      if (start.current == null) return;
      start.current = null;
      const far = pulled.current >= LINE;
      pulled.current = 0;
      setPull(0);
      if (!far) return setPhase("idle");
      const newest = qc.getQueryState([...STATE_KEY])?.dataUpdatedAt ?? Math.max(0, ...qc.getQueryCache().getAll().map((q) => q.state.dataUpdatedAt));
      const fresh = !local && Date.now() - newest < MIN_GAP_MS;
      const shown = new Promise((r) => setTimeout(r, 1400)); // long enough to read the line
      if (fresh) {
        setPhase("resting");
        await shown;
      } else {
        setPhase("refreshing");
        await Promise.all([qc.invalidateQueries({ queryKey: STATE_KEY }), shown]);
      }
      setPhase("idle");
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
    window.addEventListener("touchcancel", up);
    return () => {
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
      window.removeEventListener("touchcancel", up);
    };
  }, [qc, local]);

  if (phase === "idle") return null;
  const held = phase === "refreshing" || phase === "resting";
  const g = held ? 1 : Math.min(1, pull / LINE); // how grown the sprout is
  const offset = held ? LINE : pull;
  const part = (from: number, to: number) => Math.max(0, Math.min(1, (g - from) / (to - from)));
  const stem = part(0.05, 0.45), left = part(0.4, 0.75), right = part(0.65, 1);
  return (
    <div
      role={held ? "status" : undefined}
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-40 flex flex-col items-center gap-2"
      style={{ top: `calc(env(safe-area-inset-top, 0px) + ${offset - 40}px)`, opacity: Math.min(1, g * 1.6) }}
    >
      <span className="grid size-12 place-items-center rounded-full border border-(--border) bg-(--surface) shadow-lg">
        <svg viewBox="0 0 100 100" className={`size-9 ${phase === "refreshing" ? "animate-[sway_1s_ease-in-out_infinite]" : ""}`} style={{ transformOrigin: "50% 78%" }} aria-hidden="true">
          <path d="M28 78q22-12 44 0z" fill="#3a3a36" />
          <path d="M50 73V48" stroke="#f2f2ef" strokeWidth="6" strokeLinecap="round" pathLength={1} strokeDasharray={`${stem} 1`} />
          <path d="M50 56c-14 0-22-10-22-22 12 0 22 8 22 22z" fill="#f2f2ef" style={{ transform: `scale(${left})`, transformOrigin: "50px 56px" }} />
          <path d="M50 50c0-16 10-26 24-26 0 14-10 26-24 26z" fill="#c6f432" style={{ transform: `scale(${right})`, transformOrigin: "50px 50px" }} />
        </svg>
      </span>
      {g >= 0.35 && (
        <span className="max-w-[80vw] rounded-full bg-(--surface) px-3 py-1 text-center text-[13px] text-(--text-secondary) shadow-lg">
          {line}
          {phase === "refreshing" && <span className="sr-only"> Refreshing</span>}
        </span>
      )}
    </div>
  );
}

"use client";
import { Check, MoreHorizontal, Pencil, Play, X } from "@/components/pixel/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutate } from "@/data/client";
import { formatTime } from "@/lib/dates";
import { indexChecks, statusOf } from "@/lib/habits";
import type { AppState, CheckKind, Habit } from "@/lib/types";
import { BottomSheet } from "./arc/bottom-sheet/bottom-sheet";
import { Button } from "./arc/button/button";
import { useToast } from "./toast";

type Row = { habit: Habit; kind: CheckKind | null };

/**
 * Today's tickable habits, for Today and for a goal's page: `row` draws one, and `sheet` (render it once)
 * holds every other choice for the row that was opened.
 */
export function useChecklist(data: AppState | undefined) {
  const { run } = useMutate();
  const toast = useToast();
  const router = useRouter();
  const [picked, setPicked] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const today = data?.today ?? "";
  const floor = !!data?.floorDays.includes(today);
  const habit = data?.habits.find((h) => h.id === picked && !h.archivedOn);
  const open = data && habit ? { habit, kind: statusOf(indexChecks(data.checks), habit.id, today) } : null;

  /** Records a habit for today, or clears it (null). Any habit, in any order, as often as you like; the toast takes it back. */
  const mark = async (h: Habit, kind: CheckKind | null, before: CheckKind | null) => {
    const put = (k: CheckKind | null) =>
      k ? run("checkIn", { habitId: h.id, date: today, kind: k }) : run("undoCheckIn", { habitId: h.id, date: today });
    const res = await put(kind);
    if (!res.ok) return toast.fail(res.error);
    const said =
      kind === "full" ? `${h.name} done`
      : kind === "min" ? `${h.name} done, the tiny version`
      : kind === "missed" ? `${h.name} marked as missed. Tomorrow counts.`
      : `${h.name} is back on the list`;
    toast.say(said, {
      label: "Undo",
      run: () => void put(before).then((r) => !r.ok && toast.fail(r.error)),
    });
  };
  /** What one tap on the circle means: the full version, or the tiny one on an easy day or when that's all there is. */
  const tapKind = (h: Habit): CheckKind => (h.full && !floor ? "full" : "min");

  const row = ({ habit, kind }: Row, opts: { inCard?: boolean; aside?: string } = {}) => (
    <HabitRow
      key={habit.id}
      habit={habit}
      kind={kind}
      floor={floor}
      inCard={opts.inCard}
      aside={opts.aside ?? (habit.reminder ? formatTime(habit.reminder) : undefined)}
      onTap={() => void mark(habit, kind ? null : tapKind(habit), kind)}
      onMore={() => {
        setPicked(habit.id);
        setSheet(true);
      }}
    />
  );

  return {
    row,
    sheet: (
      <BottomSheet
        open={sheet && !!open}
        onOpenChange={setSheet}
        title={open?.habit.name ?? "Habit"}
        description={open?.habit.reminder ? formatTime(open.habit.reminder) : "Any time today"}
        detents={[0.6]}
      >
        {open && (
          <HabitSheet
            habit={open.habit}
            kind={open.kind}
            floor={floor}
            onMark={(k) => {
              setSheet(false);
              if (k !== open.kind) void mark(open.habit, k, open.kind);
            }}
            onGo={(href) => {
              setSheet(false);
              router.push(href);
            }}
          />
        )}
      </BottomSheet>
    ),
  };
}

/** One of today's habits. The circle ticks and unticks it; the rest of the row opens every other choice. */
function HabitRow({ habit, kind, floor, inCard, aside, onTap, onMore }: { habit: Habit; kind: CheckKind | null; floor: boolean; /** Inside a goal's card, which draws the border. */ inCard?: boolean; aside?: string; onTap: () => void; onMore: () => void }) {
  const done = kind === "full" || kind === "min";
  const detail =
    kind === "min" && habit.full ? `Tiny version: ${habit.min}`
    : kind === "missed" ? "Missed today"
    : floor || !habit.full ? habit.min
    : habit.full;
  const circle =
    kind === "full" ? "border-(--accent) bg-(--accent) text-(--accent-foreground)"
    : kind === "min" ? "border-(--accent) text-(--accent)"
    : kind === "missed" ? "border-(--border-strong) text-(--text-muted)"
    : "border-(--border-strong) text-transparent";
  return (
    <li className={`flex items-stretch ${inCard ? "border-t border-(--border)" : "rounded-2xl border border-(--border) bg-(--surface)"}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={kind === "missed" ? `${habit.name}, missed. Clear it` : habit.name}
        onClick={onTap}
        className="grid w-[60px] flex-none place-items-center rounded-l-2xl active:bg-(--surface-muted)"
      >
        <span className={`grid size-8 place-items-center rounded-full border-2 transition-colors ${circle}`}>
          {kind === "missed" ? <X size={16} strokeWidth={2.75} aria-hidden="true" /> : <Check size={17} strokeWidth={3} aria-hidden="true" />}
        </span>
      </button>
      <button type="button" onClick={onMore} aria-label={`More for ${habit.name}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-r-2xl py-3.5 pr-4 text-left active:bg-(--surface-muted)">
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-[16px] font-semibold ${kind ? "text-(--text-secondary)" : ""}`}>{habit.name}</span>
          <span className="block truncate text-[13px] text-(--text-secondary)">{detail}</span>
        </span>
        {aside && <span className="flex-none text-xs text-(--text-muted)">{aside}</span>}
        <MoreHorizontal size={18} className="flex-none text-(--text-muted)" aria-hidden="true" />
      </button>
    </li>
  );
}

/** Everything you can say about a habit today. The current answer is marked; picking another replaces it. */
function HabitSheet({ habit, kind, floor, onMark, onGo }: { habit: Habit; kind: CheckKind | null; floor: boolean; onMark: (k: CheckKind | null) => void; onGo: (href: string) => void }) {
  const choice = (k: CheckKind | null, title: string, sub?: string) => (
    <Button
      variant="secondary"
      size="lg"
      aria-pressed={kind === k}
      onClick={() => onMark(k)}
      className={`!h-auto !min-h-14 !w-full !px-4 !py-2.5 row-button ${kind === k ? "!border-(--accent)" : ""}`}
    >
      <span className="flex w-full items-center gap-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-(--foreground)">{title}</span>
          {sub && <span className="block truncate text-[13px] font-normal text-(--text-secondary)">{sub}</span>}
        </span>
        {kind === k && <Check size={18} className="flex-none text-(--accent)" aria-hidden="true" />}
      </span>
    </Button>
  );
  return (
    <div className="flex flex-col gap-2 pb-2">
      {habit.full && choice("full", "Done", habit.full)}
      {choice("min", habit.full ? "Tiny version" : "Done", habit.min)}
      {choice("missed", "Didn\u2019t do it today")}
      {kind && choice(null, "Clear it", "Back to not done yet")}
      <div className="flex gap-2 pt-1">
        {habit.focus && !floor && (
          <Button variant="ghost" className="flex-1" onClick={() => onGo(`/focus?habit=${habit.id}`)}>
            <Play size={16} aria-hidden="true" />25-min focus
          </Button>
        )}
        <Button variant="ghost" className="flex-1" onClick={() => onGo(`/habits/edit?id=${habit.id}`)}>
          <Pencil size={16} aria-hidden="true" />Edit habit
        </Button>
      </div>
    </div>
  );
}

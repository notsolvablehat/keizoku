"use client";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, X } from "@/components/pixel/icons";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useAppState } from "@/data/client";
import { addDays, formatTime, longDay, weekdayMon0, type ISODate } from "@/lib/dates";
import { activeHabits, countsOn, dayProgress, HISTORY_DAYS, indexChecks, statusOf } from "@/lib/habits";
import type { CheckKind, Habit } from "@/lib/types";
import { Button } from "../arc/button/button";
import { LoadState } from "../app-shell";

/**
 * The week at a glance, opened from Today (not a tab). Rows are habits, columns are Monday to Sunday:
 * a filled dot for done, a ring for the tiny version, a cross for missed, a faint dot for still to come.
 * Each day's header is a small ring of how much of that day got done; tapping a day lists it underneath.
 */
export function WeekScreen() {
  const { data, error, refetch } = useAppState();
  const router = useRouter();
  const [offset, setOffset] = useState(0);
  const [picked, setPicked] = useState<ISODate | null>(null);

  const view = useMemo(() => {
    if (!data) return null;
    const idx = indexChecks(data.checks);
    const monday = addDays(data.today, -weekdayMon0(data.today) - offset * 7);
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    const habits = activeHabits(data.habits);
    const progress = days.map((d) => (d > data.today ? null : dayProgress(data.habits, idx, d)));
    let done = 0, asked = 0;
    for (const p of progress) if (p) { done += p.done; asked += p.total; }
    const best = progress.reduce<{ day: ISODate; share: number } | null>((b, p, i) => {
      if (!p || !p.total) return b;
      const share = p.done / p.total;
      return !b || share > b.share ? { day: days[i], share } : b;
    }, null);
    return { idx, days, habits, progress, done, asked, best };
  }, [data, offset]);

  if (!data || !view) return <LoadState error={error} retry={() => refetch()} />;
  const { idx, days, habits, progress, done, asked, best } = view;
  const day = picked && days.includes(picked) ? picked : days.includes(data.today) ? data.today : days[6];
  const oldest = addDays(data.today, -HISTORY_DAYS);

  return (
    <main className="pt-safe pb-dock flex flex-col gap-4 px-5">
      <div className="-mx-2 flex items-center justify-between">
        <Button variant="ghost" aria-label="Back to Today" onClick={() => router.push("/today")} className="!size-11 !p-0">
          <ArrowLeft size={22} aria-hidden="true" />
        </Button>
        <span className="flex items-center gap-1">
          <Button variant="ghost" aria-label="Week before" disabled={days[0] <= oldest} onClick={() => setOffset((o) => o + 1)} className="!size-11 !p-0">
            <ChevronLeft size={20} aria-hidden="true" />
          </Button>
          <Button variant="ghost" aria-label="Week after" disabled={offset === 0} onClick={() => setOffset((o) => o - 1)} className="!size-11 !p-0">
            <ChevronRight size={20} aria-hidden="true" />
          </Button>
        </span>
      </div>

      <div>
        <p className="text-[13px] font-medium text-(--text-secondary)">
          {offset === 0 ? "This week" : offset === 1 ? "Last week" : `${offset} weeks ago`}
        </p>
        <h1 className="mt-0.5 text-[30px] leading-tight font-bold tracking-tight">
          {asked ? `${done} of ${asked} done` : "Nothing asked yet"}
        </h1>
        {best && best.share > 0 && (
          <p className="mt-1 text-sm text-(--text-secondary)">
            Best day so far: {new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(new Date(`${best.day}T12:00:00`))}.
          </p>
        )}
      </div>

      <div className="contents md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:items-start md:gap-10">
      <div className="contents md:flex md:flex-col md:gap-4">
      <section aria-label="Habits by day" className="rounded-(--radius-panel) border border-(--border) bg-(--surface) px-3 pt-3 pb-2">
        <div className="grid grid-cols-[minmax(0,1fr)_repeat(7,2rem)] items-center lg:grid-cols-[minmax(0,1fr)_repeat(7,3rem)] gap-x-1 gap-y-2.5">
          <span />
          {days.map((d, i) => (
            <button
              key={d}
              type="button"
              onClick={() => setPicked(d)}
              aria-pressed={d === day}
              aria-label={longDay(d)}
              className={`flex flex-col items-center gap-1 rounded-lg py-1 ${d === day ? "bg-(--surface-muted)" : ""}`}
            >
              <span className={`text-[11px] font-semibold ${d === data.today ? "text-(--accent)" : "text-(--text-muted)"}`}>
                {"MTWTFSS"[i]}
              </span>
              <DayRing share={progress[i] && progress[i]!.total ? progress[i]!.done / progress[i]!.total : null} />
            </button>
          ))}
          {habits.map((h) => (
            <Row key={h.id} habit={h} days={days} today={data.today} status={(d) => statusOf(idx, h.id, d)} />
          ))}
        </div>
      </section>

      <Legend />
      </div>

      <DayList day={day} today={data.today} habits={habits} status={(h) => statusOf(idx, h.id, day)} />
      </div>
    </main>
  );
}

function Row({ habit, days, today, status }: { habit: Habit; days: ISODate[]; today: ISODate; status: (d: ISODate) => CheckKind | null }) {
  return (
    <>
      <span className="truncate pr-1 text-[13px] font-medium">{habit.name}</span>
      {days.map((d) => (
        <span key={d} className="grid place-items-center">
          <Cell asked={countsOn(habit, d)} future={d > today} kind={status(d)} />
        </span>
      ))}
    </>
  );
}

/** One day for one habit. Not asked that day: nothing. Still to come: a faint dot. */
function Cell({ asked, future, kind }: { asked: boolean; future: boolean; kind: CheckKind | null }) {
  if (!asked) return <span className="size-1 rounded-full bg-(--border)" aria-label="Not asked" />;
  if (kind === "full") return <span className="grid size-[18px] place-items-center rounded-full bg-(--accent) text-(--accent-foreground)" aria-label="Done"><Check size={12} strokeWidth={3} /></span>;
  if (kind === "min") return <span className="size-[18px] rounded-full border-2 border-(--accent)" aria-label="Tiny version" />;
  if (kind === "missed") return <span className="grid size-[18px] place-items-center text-(--text-muted)" aria-label="Missed"><X size={14} strokeWidth={2.5} /></span>;
  if (future) return <span className="size-2 rounded-full bg-(--border-strong)" aria-label="Still to come" />;
  return <span className="size-[18px] rounded-full border border-dashed border-(--border-strong)" aria-label="Not done" />;
}

/** A small ring filled by the share of a day's habits done; a dashed ring for days still to come. */
function DayRing({ share }: { share: number | null }) {
  const r = 9, c = 2 * Math.PI * r;
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r={r} fill="none" stroke="var(--border)" strokeWidth="3" strokeDasharray={share === null ? "2 3" : undefined} />
      {share !== null && share > 0 && (
        <circle cx="12" cy="12" r={r} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${share * c} ${c}`} transform="rotate(-90 12 12)" />
      )}
    </svg>
  );
}

function Legend() {
  const item = (cell: React.ReactNode, label: string) => (
    <span className="flex items-center gap-1.5">{cell}<span>{label}</span></span>
  );
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-(--text-secondary)">
      {item(<Cell asked future={false} kind="full" />, "Done")}
      {item(<Cell asked future={false} kind="min" />, "Tiny version")}
      {item(<Cell asked future={false} kind="missed" />, "Missed")}
      {item(<Cell asked future={false} kind={null} />, "Not done")}
    </div>
  );
}

/** The picked day, habit by habit, in Today's order. */
function DayList({ day, today, habits, status }: { day: ISODate; today: ISODate; habits: Habit[]; status: (h: Habit) => CheckKind | null }) {
  const asked = habits.filter((h) => countsOn(h, day));
  const word = (k: CheckKind | null) =>
    k === "full" ? "Done" : k === "min" ? "Tiny version" : k === "missed" ? "Missed" : day > today ? "Coming up" : day === today ? "Still to do" : "Not done";
  return (
    <section className="flex flex-col gap-1">
      <h2 className="text-[13px] font-medium text-(--text-secondary)">{day === today ? "Today" : longDay(day)}</h2>
      {asked.length === 0 ? (
        <p className="py-2 text-sm text-(--text-muted)">Nothing was asked of this day.</p>
      ) : (
        <ul className="flex flex-col">
          {asked.map((h) => {
            const k = status(h);
            return (
              <li key={h.id} className="flex items-center gap-3 border-b border-(--border) py-3 last:border-0">
                <Cell asked future={day > today} kind={k} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{h.name}</span>
                  {h.reminder && <span className="text-xs text-(--text-muted)">{formatTime(h.reminder)}</span>}
                </span>
                <span className={`text-[13px] ${k === "full" || k === "min" ? "text-(--accent)" : "text-(--text-secondary)"}`}>{word(k)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

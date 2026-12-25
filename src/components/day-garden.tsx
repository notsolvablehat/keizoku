"use client";
import { useEffect, useMemo, useState } from "react";
import type { CheckKind } from "@/lib/types";
import { PixelScene } from "./pixel/scene";
import { gardenScene, hourNow, skyAt, TINY, type Garden } from "./pixel/scenes";

export const growthOf = (kind: CheckKind | null) => (kind === "full" ? 1 : kind === "min" ? TINY : 0);

/** The hour, checked every few minutes, so the sky moves on while the screen stays open. */
export function useHour() {
  const [hour, setHour] = useState(hourNow);
  useEffect(() => {
    const t = setInterval(() => setHour(hourNow()), 5 * 60_000);
    return () => clearInterval(t);
  }, []);
  return hour;
}

/**
 * Today as a garden: one plant per habit, in the list's order. Done stands tall, the tiny version is a sprout and
 * the rest is bare soil. The sky follows the clock; an easy day rains until everything is done.
 */
export function DayGarden({ plants, easy }: { plants: { id: string; kind: CheckKind | null }[]; easy: boolean }) {
  const hour = useHour();
  const total = plants.length, done = plants.filter((x) => growthOf(x.kind) > 0).length, all = done === total;
  const to: Garden = { ...skyAt(hour), rain: easy && !all ? 1 : 0, joy: all ? 1 : 0 };
  plants.forEach((x, i) => { to[`g${i}`] = growthOf(x.kind); });
  const make = useMemo(() => gardenScene({ n: total }), [total]);
  const seeds = Object.fromEntries(plants.map((_, i) => [`g${i}`, 0]));
  return (
    <div role="img" aria-label={`${done} of ${total} habits done today${easy ? ", easy day" : ""}`} className="relative -mx-5 h-[204px] flex-none md:h-[280px] overflow-hidden bg-[#141414] sm:mx-0 sm:rounded-2xl">
      <PixelScene key={plants.map((x) => x.id).join()} make={make} to={to} from={seeds} />
      <div className="absolute inset-x-5 bottom-2 flex items-baseline justify-between text-[15px] text-[#f2f2ef]" aria-hidden="true">
        <span><strong className="font-bold tabular-nums">{done} of {total}</strong> done today</span>
        {easy && <span className="text-[13px]">Easy day</span>}
      </div>
    </div>
  );
}

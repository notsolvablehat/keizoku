"use client";
import { goalProgress } from "@/lib/goals";
import { PixelScene } from "../pixel/scene";
import { vineScene } from "../pixel/scenes";

type Progress = ReturnType<typeof goalProgress>;

/** A goal as a vine: one leaf per week (per day for short ones), bigger the more of its days had something done. */
export function GoalVine({ progress, height, bloom = false, still = false }: { progress: Progress; height: number; /** The goal was reached: the flower opens. */ bloom?: boolean; /** Several on one screen: hold them still. */ still?: boolean }) {
  const { bars, count } = progress;
  const make = (s: { grow: number; bloom: number }) => ({ ...vineScene(bars, count > 18 || height < 80 ? 2 : 3)(s), frozen: still });
  return (
    <span
      role="img"
      aria-label={`${progress.daily ? "Day" : "Week"} ${progress.at} of ${count}. You showed up on ${progress.shown} of ${progress.asked} days.`}
      className="relative block w-full overflow-hidden"
      style={{ height }}
    >
      <PixelScene key={JSON.stringify(bars)} make={make} to={{ grow: 1, bloom: bloom ? 1 : 0 }} from={still ? undefined : { grow: 0, bloom: 0 }} ms={still ? 0 : 1400} />
    </span>
  );
}

import { goalProgress } from "@/lib/goals";

type Progress = ReturnType<typeof goalProgress>;

/** One bar per week of a goal (per day for short ones). The fill is how many of its days had something done; the current one is in the accent colour. */
export function GoalBars({ progress, height, className }: { progress: Progress; height: number; className?: string }) {
  const n = progress.count;
  return (
    <div
      role="img"
      aria-label={`${progress.daily ? "Day" : "Week"} ${progress.at} of ${n}. You showed up on ${progress.shown} of ${progress.asked} days.`}
      className={`flex w-full ${className ?? ""}`}
      style={{ height, gap: n > 60 ? 1 : n > 24 ? 2 : n > 14 ? 3 : 5 }}
    >
      {progress.bars.map((b, i) => (
        <span key={i} className="flex min-w-0 flex-1 items-end overflow-hidden bg-(--surface-muted)" style={{ borderRadius: n > 24 ? 2 : 5 }}>
          <span
            className={`w-full transition-[height] duration-300 motion-reduce:transition-none ${b.state === "now" ? "bg-(--accent)" : "bg-(--foreground)"}`}
            style={{ height: b.state === "ahead" ? 0 : `${b.share * 100}%` }}
          />
        </span>
      ))}
    </div>
  );
}

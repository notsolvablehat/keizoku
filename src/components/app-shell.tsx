"use client";
import { RotateCw } from "@/components/pixel/icons";
import { useAppState } from "@/data/client";
import { ownHabits } from "@/lib/habits";
import { Button } from "./arc/button/button";
import { EmptyState } from "./arc/empty-state/empty-state";
import { Skeleton } from "./arc/skeleton/skeleton";
import { Dock } from "./dock";
import { GoalQuestion } from "./goals/goal-question";

/**
 * Every signed-in screen. Phones: one column with the floating dock. Tablets (md): the full width, up to 64rem, and the
 * screens put their cards side by side. Computers (lg): the dock becomes a sidebar.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { data } = useAppState();
  return (
    <div className="mx-auto min-h-dvh max-w-md md:max-w-none lg:pl-60">
      <div className="md:mx-auto md:max-w-5xl md:px-5 lg:px-8">{children}</div>
      <GoalQuestion />
      <Dock anchors={data ? ownHabits(data.habits).length : 0} quotas={data?.quotas.length ?? 0} />
    </div>
  );
}

/** While the first read is on its way (uiarc Skeleton), or if it failed (uiarc EmptyState with a retry). */
export function LoadState({ error, retry }: { error?: unknown; retry?: () => void }) {
  if (error) {
    return (
      <div className="px-5 pt-32">
        <EmptyState
          title="Couldn't load your day"
          description={(error as Error)?.message || "Check your connection and try again."}
          action={retry && <Button variant="secondary" onClick={retry}><RotateCw size={16} aria-hidden="true" />Try again</Button>}
        />
      </div>
    );
  }
  return (
    <div className="pt-safe flex flex-col gap-6 px-5">
      <Skeleton label="Loading your day" lines={2} />
      <Skeleton label="Loading your habits" lines={4} avatar />
    </div>
  );
}

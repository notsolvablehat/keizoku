"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAppState } from "@/data/client";
import { isWaiting, openGoals } from "@/lib/goals";

/** Which questions this device has already opened by itself (goal and date, so a goal given more time asks again). */
const KEY = "keizoku.goals-asked";
const read = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
};

/**
 * The first time Keizoku opens after a goal's last day, its question comes up by itself, reminders or not.
 * Once only: "Decide later" leaves a card on Today instead.
 */
export function GoalQuestion() {
  const { data, isPlaceholderData } = useAppState();
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    // Only from Today, where the app opens: never in the middle of something else. The saved copy may be out of date.
    if (!data || isPlaceholderData || path !== "/today") return;
    const asked = read();
    const g = openGoals(data.goals).find((x) => isWaiting(x, data.today) && !asked.includes(`${x.id} ${x.endsOn}`));
    if (g) router.push(`/goals/end?id=${g.id}`);
  }, [data, isPlaceholderData, path, router]);
  return null;
}

export function rememberAsked(id: string, endsOn: string) {
  const key = `${id} ${endsOn}`;
  const asked = read();
  if (asked.includes(key)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([...asked, key].slice(-50)));
  } catch {
    // Private browsing: it asks again next time.
  }
}

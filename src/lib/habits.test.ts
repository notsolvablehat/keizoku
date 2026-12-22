import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import {
  activeHabits,
  ownHabits,
  bestStreak, countsOn, currentStreak, dayProgress, describeDays, EVERY_DAY, heatLevel, heatmap, indexChecks,
  isScheduledDay, missedYesterday, neverMissedTwiceSince, nextMilestone, nextUp,
} from "./habits";
import type { CheckIn, Habit } from "./types";

const TODAY = "2026-12-21"; // a Monday
const h = (id: string, over: Partial<Habit> = {}): Habit => ({
  id, name: id, full: "full", min: "min", days: EVERY_DAY, reminder: null, focus: false, position: 0,
  startedOn: "2026-11-01", archivedOn: null, fixed: null, ...over,
});
const checks = (habitIds: string[], dates: string[], kind: "full" | "min" = "min"): CheckIn[] =>
  dates.flatMap((date) => habitIds.map((habitId) => ({ habitId, date, kind })));
const back = (n: number) => addDays(TODAY, -n);

describe("schedule", () => {
  it("reads the weekday mask, Monday = bit 0", () => {
    expect(isScheduledDay(1, TODAY)).toBe(true);
    expect(isScheduledDay(2, TODAY)).toBe(false);
    expect(isScheduledDay(64, "2026-12-20")).toBe(true); // Sunday
  });
  it("only counts days between start and archive", () => {
    const x = h("a", { startedOn: "2026-12-10", archivedOn: "2026-12-20" });
    expect(countsOn(x, "2026-12-09")).toBe(false);
    expect(countsOn(x, "2026-12-10")).toBe(true);
    expect(countsOn(x, "2026-12-19")).toBe(true);
    expect(countsOn(x, "2026-12-20")).toBe(false);
  });
  it("describes common masks", () => {
    expect(describeDays(EVERY_DAY)).toBe("Every day");
    expect(describeDays(31)).toBe("Weekdays");
    expect(describeDays(5)).toBe("Mon, Wed");
  });
});

describe("a day", () => {
  it("is kept when every habit has at least its minimum", () => {
    const hs = [h("a"), h("b")];
    expect(dayProgress(hs, indexChecks(checks(["a"], [TODAY])), TODAY)).toEqual({ total: 2, done: 1, full: 0, kept: false });
    expect(dayProgress(hs, indexChecks(checks(["a", "b"], [TODAY])), TODAY).kept).toBe(true);
  });
  it("asks nothing when no habit is scheduled", () => {
    expect(dayProgress([h("a", { days: 2 })], indexChecks([]), TODAY).kept).toBeNull();
  });
  it("next up follows position and skips done ones", () => {
    const hs = [h("b", { position: 1 }), h("a", { position: 0 })];
    expect(nextUp(hs, indexChecks([]), TODAY)?.id).toBe("a");
    expect(nextUp(hs, indexChecks(checks(["a"], [TODAY])), TODAY)?.id).toBe("b");
    expect(nextUp(hs, indexChecks(checks(["a", "b"], [TODAY])), TODAY)).toBeNull();
  });
});

describe("streaks", () => {
  const hs = [h("a")];
  it("counts kept days back from yesterday when today isn't done yet", () => {
    const idx = indexChecks(checks(["a"], [back(1), back(2), back(3)]));
    expect(currentStreak(hs, idx, TODAY)).toBe(3);
  });
  it("adds today once it's kept", () => {
    const idx = indexChecks(checks(["a"], [TODAY, back(1)]));
    expect(currentStreak(hs, idx, TODAY)).toBe(2);
  });
  it("breaks on a missed day", () => {
    const idx = indexChecks(checks(["a"], [back(1), back(3)]));
    expect(currentStreak(hs, idx, TODAY)).toBe(1);
  });
  it("skips days with nothing scheduled", () => {
    const weekdays = [h("a", { days: 31 })]; // Mon–Fri
    const idx = indexChecks(checks(["a"], ["2026-12-18", "2026-12-17"])); // Fri, Thu; weekend skipped
    expect(currentStreak(weekdays, idx, TODAY)).toBe(2);
  });
  it("finds the best run", () => {
    const idx = indexChecks(checks(["a"], [back(10), back(9), back(8), back(7), back(3), back(2)]));
    expect(bestStreak(hs, idx, back(20), TODAY)).toBe(4);
  });
  it("milestones step 7, 30, 100, 365", () => {
    expect(nextMilestone(0)).toBe(7);
    expect(nextMilestone(7)).toBe(30);
    expect(nextMilestone(364)).toBe(365);
  });
});

describe("never miss twice", () => {
  const hs = [h("a", { startedOn: back(10) })];
  it("flags a missed yesterday until today is kept", () => {
    expect(missedYesterday(hs, indexChecks(checks(["a"], [back(2)])), TODAY)).toBe(true);
    expect(missedYesterday(hs, indexChecks(checks(["a"], [back(2), TODAY])), TODAY)).toBe(false);
    expect(missedYesterday(hs, indexChecks(checks(["a"], [back(1)])), TODAY)).toBe(false);
  });
  it("dates the streak of no double misses", () => {
    const kept = [back(10), back(9), back(6), back(5), back(3), back(2), back(1)]; // missed 8,7 (double) and 4 (single)
    expect(neverMissedTwiceSince(hs, indexChecks(checks(["a"], kept)), back(10), TODAY)).toBe(back(6));
  });
});

describe("heatmap", () => {
  it("has 16 Monday-first weeks ending this week", () => {
    const cells = heatmap([h("a")], indexChecks([]), TODAY);
    expect(cells).toHaveLength(112);
    expect(cells[cells.length - 7].date).toBe(TODAY);
    expect(cells[cells.length - 1].future).toBe(true);
  });
  it("shades by share done", () => {
    expect(heatLevel({ date: TODAY, done: 0, total: 5, future: false })).toBe(0);
    expect(heatLevel({ date: TODAY, done: 1, total: 5, future: false })).toBe(1);
    expect(heatLevel({ date: TODAY, done: 5, total: 5, future: false })).toBe(5);
  });
});

describe("built-in habits", () => {
  it("puts Wake up first and Bedtime last, and leaves them out of the count of 5", () => {
    const list = [h("read", { position: 0 }), h("bed", { fixed: "sleep", position: -5 }), h("wake", { fixed: "wake", position: 99 }), h("walk", { position: 1 })];
    expect(activeHabits(list).map((x) => x.id)).toEqual(["wake", "read", "walk", "bed"]);
    expect(ownHabits(list).map((x) => x.id)).toEqual(["read", "walk"]);
  });
});

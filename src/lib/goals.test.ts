import { describe, expect, it } from "vitest";
import { addDays, addMonths, dayDate } from "./dates";
import { daysLeft, endOf, goalProgress, groupByGoal, isWaiting, lengthOf, openGoals, timeUp } from "./goals";
import { EVERY_DAY, indexChecks } from "./habits";
import type { Goal, Habit } from "./types";

const goal = (over: Partial<Goal> = {}): Goal => ({ id: "g", name: "Run a 10k", startedOn: "2026-12-25", endsOn: "2027-01-01", outcome: null, closedOn: null, ...over });
const habit = (id: string, over: Partial<Habit> = {}): Habit => ({
  id, name: id, full: null, min: "min", days: EVERY_DAY, reminder: null, focus: false, position: 0,
  startedOn: "2026-10-01", archivedOn: null, fixed: null, goalId: "g", ...over,
});
const done = (id: string, days: string[]) => indexChecks(days.map((date) => ({ habitId: id, date, kind: "min" as const })));

describe("goal dates", () => {
  it("ends the same weekday for weeks and the same date for months, short months included", () => {
    expect(endOf("2026-12-25", { count: 1, unit: "weeks" })).toBe("2027-01-01");
    expect(endOf("2026-12-25", { count: 3, unit: "months" })).toBe("2027-03-25");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2026-11-30", 14)).toBe("2028-01-30");
    expect(dayDate("2027-03-25", "2026-12-25")).toBe("Thu 25 Mar 2027");
  });
  it("counts the last day, and asks the day after", () => {
    const g = goal();
    expect(daysLeft(g, "2026-12-31")).toBe("1 day left");
    expect(daysLeft(g, "2027-01-01")).toBe("Last day");
    expect(isWaiting(g, "2027-01-01")).toBe(false);
    expect(isWaiting(g, "2027-01-02")).toBe(true);
    expect(isWaiting(goal({ outcome: "reached", closedOn: "2027-01-02" }), "2027-01-02")).toBe(false);
  });
  it("reads lengths the way people say them", () => {
    expect(lengthOf("2026-12-25", "2027-01-01")).toEqual({ steps: 7, text: "1 week" });
    expect(lengthOf("2026-12-25", "2027-01-04").text).toBe("10 days");
    expect(lengthOf("2026-12-25", "2027-03-25")).toEqual({ steps: 13, text: "3 months" });
    expect(lengthOf("2026-12-25", "2027-01-25").text).toBe("1 month");
    expect(lengthOf("2026-12-25", "2027-03-19").text).toBe("12 weeks");
    expect(timeUp(goal())).toBe("Your 1 week is up");
    expect(timeUp(goal({ endsOn: "2027-03-25" }))).toBe("Your 3 months are up");
    expect(lengthOf("2026-12-25", "2028-12-25").text).toBe("24 months");
  });
});

describe("goal progress", () => {
  it("counts a day once however many habits it had, skips days nothing was asked, and leaves an open today out", () => {
    const g = goal({ startedOn: "2026-12-21", endsOn: "2027-01-18" }); // Monday, 4 weeks
    const habits = [habit("run", { days: 0b0010101 }), habit("other", { goalId: null })]; // Mon, Wed, Fri
    const p = goalProgress(g, habits, done("run", ["2026-12-21", "2026-12-25"]), "2026-12-28");
    expect([p.shown, p.asked]).toEqual([2, 3]);
    expect([p.count, p.at]).toEqual([4, 2]);
    expect(p.bars.map((b) => b.state)).toEqual(["past", "now", "ahead", "ahead"]);
    expect(p.bars[0].share).toBeCloseTo(2 / 3);
  });
  it("draws a short goal by the day", () => {
    const p = goalProgress(goal(), [habit("a")], done("a", ["2026-12-25"]), "2026-12-26");
    expect([p.daily, p.count, p.at, p.shown, p.asked]).toEqual([true, 8, 2, 1, 1]);
  });
  it("is all past once the date has gone", () => {
    const p = goalProgress(goal(), [habit("a")], done("a", []), addDays("2027-01-01", 3));
    expect(p.bars.every((b) => b.state === "past")).toBe(true);
    expect([p.shown, p.asked]).toEqual([0, 8]);
  });
});

it("groups habits under open goals, nearest date first, and keeps the rest together", () => {
  const goals = [goal({ id: "late", endsOn: "2027-06-01" }), goal({ id: "soon" }), goal({ id: "old", outcome: "dropped", closedOn: "2026-12-26" })];
  const list = [habit("a", { goalId: "late" }), habit("b", { goalId: "soon" }), habit("c", { goalId: "old" }), habit("d", { goalId: null })].map((h) => ({ habit: h }));
  expect(openGoals(goals).map((g) => g.id)).toEqual(["soon", "late"]);
  const r = groupByGoal(list, goals);
  expect(r.groups.map((g) => [g.goal.id, g.items.map((i) => i.habit.id)])).toEqual([["soon", ["b"]], ["late", ["a"]]]);
  expect(r.rest.map((i) => i.habit.id)).toEqual(["c", "d"]);
});

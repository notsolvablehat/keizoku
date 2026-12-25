import { describe, expect, it } from "vitest";
import { headlineFor, pick } from "./copy";
import { addDays, daysInMonth, diffDays, isValidISODate, nextMonthKey, prevMonthKey, weekdayMon0 } from "./dates";
import { habitInput, habitIssues, habitJoke, overLimitMessage } from "./validate";

const ok = { name: "Read", full: "30 minutes of a book", min: "2 pages", days: 127 };

describe("habit form checks", () => {
  it("passes a good habit, with or without a full version", () => {
    expect(habitIssues(ok, [])).toEqual({});
    expect(habitIssues({ ...ok, full: "" }, [])).toEqual({});
  });
  it("words each problem for people", () => {
    expect(habitIssues({ ...ok, name: " " }, []).name).toBe("Give your habit a name.");
    expect(habitIssues(ok, ["read"]).name).toBe("You already have \u201cRead\u201d. Try another name.");
    expect(habitIssues({ ...ok, min: "" }, []).min).toMatch(/keeps the chain alive/);
    expect(habitIssues({ ...ok, min: "zero" }, []).min).toMatch(/Try one push-up/);
    expect(habitIssues({ ...ok, min: "30 Minutes of a book" }, []).min).toMatch(/smaller than the full/);
    expect(habitIssues({ ...ok, days: 0 }, []).days).toBe("Pick at least one day.");
  });
  it("jokes about the scrolling loophole", () => {
    expect(habitJoke("Doomscroll less")).toMatch(/quota, not a habit/);
    expect(habitJoke("Read")).toBeNull();
  });
  it("has something to say past five habits", () => {
    expect(overLimitMessage(5)).toBeNull();
    expect(overLimitMessage(6)?.title).toBe("A sixth habit? Bold.");
    expect(overLimitMessage(7)?.title).toMatch(/superhero/);
    expect(overLimitMessage(10)?.title).toMatch(/costume/);
    expect(overLimitMessage(13)?.title).toMatch(/ceiling/);
  });
  it("the API schema empties a blank full version", () => {
    const r = habitInput.parse({ ...ok, full: "  ", reminder: null, focus: false, today: "2026-12-21" });
    expect(r.full).toBeNull();
  });
});

describe("dates", () => {
  it("does calendar maths without time zones", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(diffDays("2026-12-01", "2026-12-21")).toBe(20);
    expect(weekdayMon0("2026-12-21")).toBe(0);
    expect(daysInMonth("2026-02")).toBe(28);
    expect(nextMonthKey("2026-12")).toBe("2027-01");
    expect(prevMonthKey("2026-01")).toBe("2025-12");
    expect(isValidISODate("2026-02-30")).toBe(false);
  });
});

describe("copy", () => {
  it("picks steadily for one seed", () => {
    const list = ["a", "b", "c"];
    expect(pick(list, 0.42)).toBe(pick(list, 0.42));
    expect(list).toContain(pick(list, 0.99, 3));
  });
  it("headlines fit the day", () => {
    expect(headlineFor(0, 5, 0.1, true)).toBe("Easy day. The tiny versions count.");
    expect(headlineFor(0, 0, 0.1, false)).toMatch(/Rest is a habit/);
    expect(headlineFor(4, 6, 0.1, false)).toMatch(/^Four down/);
    expect(headlineFor(12, 20, 0.1, false)).toMatch(/^12 down/);
    expect(["All done. Well done.", "Done and dusted.", "Every habit, every one."]).toContain(headlineFor(5, 5, 0.3, false));
  });
});

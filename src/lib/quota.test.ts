import { describe, expect, it } from "vitest";
import { formatMinutes, nextMonthPool, perDay, poolAdvice, poolForMonth, prorate } from "./quota";
import type { Quota } from "./types";
import { pendingRaise, usedInMonth, usedOn } from "./quota";

const q: Quota = { id: "q", app: "X", package: null, monthlyMinutes: 600, startedOn: "2026-11-05", strict: false, raisedMinutes: null, raisedFrom: null };

describe("pools", () => {
  it("pro-rates the first month from the day it was set up", () => {
    expect(prorate(600, "2026-12-01")).toBe(600);
    expect(prorate(620, "2026-12-21")).toBe(220); // 11 of 31 days
    expect(poolForMonth({ ...q, startedOn: "2026-12-21" }, [], "2026-12")).toBe(prorate(600, "2026-12-21"));
  });
  it("takes double what was borrowed last month", () => {
    const borrows = [{ quotaId: "q", month: "2026-11", minutes: 10 }, { quotaId: "q", month: "2026-11", minutes: 5 }];
    expect(poolForMonth(q, borrows, "2026-12")).toBe(570);
    expect(nextMonthPool(q, [{ quotaId: "q", month: "2026-12", minutes: 10 }], "2026-12")).toBe(580);
    // Borrowed this month: added now.
    expect(poolForMonth(q, [{ quotaId: "q", month: "2026-12", minutes: 15 }], "2026-12")).toBe(615);
  });
  it("makes a raise wait for its month", () => {
    const up = { ...q, raisedMinutes: 900, raisedFrom: "2027-01" };
    expect(poolForMonth(up, [], "2026-12")).toBe(600);
    expect(nextMonthPool(up, [], "2026-12")).toBe(900);
    expect(poolForMonth(up, [], "2027-01")).toBe(900);
    expect(pendingRaise(up, "2026-12")).toBe(900);
    expect(pendingRaise(up, "2027-01")).toBeNull();
  });
  it("never goes below zero, and is empty before it starts", () => {
    expect(poolForMonth(q, [{ quotaId: "q", month: "2026-11", minutes: 400 }], "2026-12")).toBe(0);
    expect(poolForMonth(q, [], "2026-10")).toBe(0);
  });
});

describe("words", () => {
  it("formats minutes", () => {
    expect(formatMinutes(480)).toBe("8h");
    expect(formatMinutes(460)).toBe("7h 40m");
    expect(formatMinutes(40)).toBe("40m");
  });
  it("splits a pool per day", () => {
    expect(perDay(600, 31)).toBe(19);
    expect(perDay(600, 0)).toBe(0);
  });
  it("teases big and tiny pools", () => {
    expect(poolAdvice(15, 14)).toContain("Bold strategy");
    expect(poolAdvice(2, 14)).toContain("Respect");
    expect(poolAdvice(10, 14)).toBe("4h less than last month. A good first squeeze.");
  });
});

describe("usage", () => {
  it("adds up one quota's counted minutes in a month", () => {
    const usage = [
      { quotaId: "q", date: "2026-12-01", minutes: 40 },
      { quotaId: "q", date: "2026-12-22", minutes: 25 },
      { quotaId: "q", date: "2026-11-30", minutes: 90 },
      { quotaId: "other", date: "2026-12-05", minutes: 70 },
    ];
    expect(usedInMonth(usage, "q", "2026-12")).toBe(65);
    expect(usedOn(usage, "q", "2026-12-22")).toBe(25);
  });
});

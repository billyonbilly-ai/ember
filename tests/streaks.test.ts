import { describe, expect, it } from "vitest";
import { currentStreak, dayCounts, lockedInCount, longestStreak } from "@/lib/streaks";
import { daysOf, fixtureRoutine, rec } from "./helpers";

describe("streaks", () => {
  // Fixture: points >= 3 include at least one block; 1-2 points are morning only.
  it("a day counts only when a rest-of-day block is checked", () => {
    expect(dayCounts(undefined)).toBe(false);
    expect(dayCounts(rec("2027-03-01", 0))).toBe(false);
    expect(dayCounts(rec("2027-03-01", 2))).toBe(false); // morning only
    expect(dayCounts(rec("2027-03-01", 3))).toBe(true); // one block
    expect(dayCounts(rec("2027-03-01", 20))).toBe(true);
  });

  it("a whole morning without a block doesn't count", () => {
    const items = fixtureRoutine();
    const morning = items.filter((i) => i.section === "morning").map((i) => i.id);
    expect(dayCounts({ date: "2027-03-01", items, done: morning, updatedAt: 0 })).toBe(false);
  });

  it("a block on its own counts", () => {
    const items = fixtureRoutine();
    const block = items.find((i) => i.section === "day")!.id;
    expect(dayCounts({ date: "2027-03-01", items, done: [block], updatedAt: 0 })).toBe(true);
  });

  it("a routine with no blocks falls back to any checked item", () => {
    const items = fixtureRoutine().filter((i) => i.section === "morning");
    expect(dayCounts({ date: "2027-03-01", items, done: [], updatedAt: 0 })).toBe(false);
    expect(dayCounts({ date: "2027-03-01", items, done: [items[0]!.id], updatedAt: 0 })).toBe(true);
  });

  it("morning-only days break the streak", () => {
    const days = daysOf([["2027-03-08", 6], ["2027-03-09", 2], ["2027-03-10", 6]]);
    expect(currentStreak(days, "2027-03-10")).toBe(1);
    expect(longestStreak(days)).toBe(1);
  });

  it("today not done yet counts from yesterday", () => {
    const days = daysOf([["2027-03-08", 20], ["2027-03-09", 15], ["2027-03-10", 10]]);
    expect(currentStreak(days, "2027-03-11")).toBe(3);
  });

  it("today done is included", () => {
    const days = daysOf([["2027-03-09", 15], ["2027-03-10", 10], ["2027-03-11", 20]]);
    expect(currentStreak(days, "2027-03-11")).toBe(3);
  });

  it("today with a block counts", () => {
    const days = daysOf([["2027-03-10", 10], ["2027-03-11", 3]]);
    expect(currentStreak(days, "2027-03-11")).toBe(2);
  });

  it("today with only morning items still counts from yesterday", () => {
    const days = daysOf([["2027-03-10", 10], ["2027-03-11", 2]]);
    expect(currentStreak(days, "2027-03-11")).toBe(1);
  });

  it("low-level days with a block keep the streak", () => {
    const days = daysOf([["2026-12-12", 10], ["2026-12-13", 20], ["2026-12-14", 3], ["2026-12-15", 4]]);
    expect(currentStreak(days, "2026-12-15")).toBe(4);
    expect(longestStreak(days)).toBe(4);
  });

  it("a gap breaks the streak", () => {
    const days = daysOf([["2027-03-07", 20], ["2027-03-09", 20], ["2027-03-10", 20]]);
    expect(currentStreak(days, "2027-03-10")).toBe(2);
    expect(currentStreak(days, "2027-03-12")).toBe(0);
  });

  it("a day left at 0% breaks the streak", () => {
    const days = daysOf([["2027-03-08", 20], ["2027-03-09", 0], ["2027-03-10", 20]]);
    expect(currentStreak(days, "2027-03-10")).toBe(1);
  });

  it("crosses the Dec 31 -> Jan 1 boundary", () => {
    const days = daysOf([["2026-12-30", 20], ["2026-12-31", 10], ["2027-01-01", 15], ["2027-01-02", 20]]);
    expect(currentStreak(days, "2027-01-02")).toBe(4);
    expect(currentStreak(days, "2027-01-03")).toBe(4);
  });

  it("crosses Feb 29 in a leap year", () => {
    const days = daysOf([["2028-02-28", 20], ["2028-02-29", 20], ["2028-03-01", 20]]);
    expect(currentStreak(days, "2028-03-01")).toBe(3);
    expect(longestStreak(days)).toBe(3);
  });

  it("empty", () => {
    expect(currentStreak({}, "2027-01-01")).toBe(0);
    expect(longestStreak({})).toBe(0);
    expect(lockedInCount({})).toBe(0);
  });

  it("longest streak", () => {
    const days = daysOf([
      ["2026-12-30", 20], ["2026-12-31", 20], ["2027-01-01", 20],
      ["2027-01-02", 2], // morning only: breaks the run
      ["2027-01-03", 10], ["2027-01-04", 10],
      ["2027-01-10", 20],
    ]);
    expect(longestStreak(days)).toBe(3);
  });

  it("locked-in count, optionally per year", () => {
    const days = daysOf([
      ["2026-12-31", 20], ["2027-01-01", 20], ["2027-01-02", 19], ["2027-06-01", 20], ["2028-01-01", 20],
    ]);
    expect(lockedInCount(days)).toBe(4);
    expect(lockedInCount(days, 2027)).toBe(2);
    expect(lockedInCount(days, 2026)).toBe(1);
    expect(lockedInCount(days, 2030)).toBe(0);
  });
});

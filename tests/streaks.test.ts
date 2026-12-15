import { describe, expect, it } from "vitest";
import { currentStreak, lockedInCount, longestStreak, qualifies } from "@/lib/streaks";
import { daysOf } from "./helpers";

describe("streaks", () => {
  it("any logged day qualifies (level >= 1)", () => {
    expect(qualifies(0)).toBe(false);
    expect(qualifies(1)).toBe(true);
    expect(qualifies(2)).toBe(true);
    expect(qualifies(4)).toBe(true);
  });

  it("today not done yet counts from yesterday", () => {
    const days = daysOf([["2027-03-08", 20], ["2027-03-09", 15], ["2027-03-10", 10]]);
    expect(currentStreak(days, "2027-03-11")).toBe(3);
  });

  it("today done is included", () => {
    const days = daysOf([["2027-03-09", 15], ["2027-03-10", 10], ["2027-03-11", 20]]);
    expect(currentStreak(days, "2027-03-11")).toBe(3);
  });

  it("today with anything logged counts", () => {
    const days = daysOf([["2027-03-10", 10], ["2027-03-11", 3]]);
    expect(currentStreak(days, "2027-03-11")).toBe(2);
  });

  it("today touched but at 0% still counts from yesterday", () => {
    const days = daysOf([["2027-03-10", 10], ["2027-03-11", 0]]);
    expect(currentStreak(days, "2027-03-11")).toBe(1);
  });

  it("Warming-up days keep the streak (Showing up, Locked in, Warming up, Warming up = 4)", () => {
    const days = daysOf([["2026-12-12", 10], ["2026-12-13", 20], ["2026-12-14", 5], ["2026-12-15", 5]]);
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
      ["2027-01-02", 0], // touched but nothing done: breaks the run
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

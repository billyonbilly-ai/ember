import { describe, expect, it } from "vitest";
import { browsableYears, daysInYearOf, FIRST_YEAR, trackingStart } from "@/lib/years";
import { defaultMeta } from "@/lib/migrations";
import { seedRoutine } from "@/lib/seed";
import type { AppState } from "@/lib/types";
import { daysOf } from "./helpers";

// 2026-12-12 10:00 in Lagos
const created = new Date("2026-12-12T10:00:00+01:00").getTime();
const state = (days: AppState["days"] = {}): AppState => ({
  routine: seedRoutine(),
  days,
  meta: defaultMeta(created),
});

describe("years", () => {
  it("tracking starts on the first-launch day in Lagos", () => {
    expect(trackingStart(state())).toBe("2026-12-12");
    // 23:30 UTC on Dec 11 is already Dec 12 in Lagos
    const s = state();
    s.meta.createdAt = new Date("2026-12-11T23:30:00Z").getTime();
    expect(trackingStart(s)).toBe("2026-12-12");
  });

  it("an earlier imported day moves the start back", () => {
    expect(trackingStart(state(daysOf([["2026-11-02", 20]])))).toBe("2026-11-02");
  });

  it("browsable years run from 2026 to the current year", () => {
    expect(FIRST_YEAR).toBe(2026);
    expect(browsableYears(state(), "2026-12-20")).toEqual([2026]);
    expect(browsableYears(state(), "2027-03-01")).toEqual([2026, 2027]);
    expect(browsableYears(state(), "2029-01-01")).toEqual([2026, 2027, 2028, 2029]);
  });

  it("filters records to one year", () => {
    const days = daysOf([["2026-12-31", 20], ["2027-01-01", 20], ["2027-12-31", 10]]);
    expect(Object.keys(daysInYearOf(days, 2027))).toEqual(["2027-01-01", "2027-12-31"]);
    expect(Object.keys(daysInYearOf(days, 2026))).toEqual(["2026-12-31"]);
  });
});

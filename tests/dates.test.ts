import { describe, expect, it } from "vitest";
import {
  addDays, dateKey, daysInMonth, daysInYear, diffDays, formatLong, formatShort, greeting,
  hourIn, isLeapYear, isValidKey, parseKey, todayKey, weekdayMon0, yearKeys,
} from "@/lib/dates";

describe("dates", () => {
  it("keys are in Africa/Lagos (UTC+1)", () => {
    expect(dateKey(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    expect(dateKey(new Date("2026-12-31T22:59:00Z"))).toBe("2026-12-31");
    expect(todayKey(new Date("2027-03-14T23:00:00Z"))).toBe("2027-03-15");
    expect(dateKey(new Date("2026-12-31T23:30:00Z"), "UTC")).toBe("2026-12-31");
  });

  it("hour in Lagos", () => {
    expect(hourIn(new Date("2027-01-01T23:30:00Z"))).toBe(0);
    expect(hourIn(new Date("2027-01-01T06:00:00Z"))).toBe(7);
  });

  it("parse and validate", () => {
    expect(parseKey("2027-02-09")).toEqual({ y: 2027, m: 2, d: 9 });
    expect(() => parseKey("2027-2-9")).toThrow();
    expect(isValidKey("2028-02-29")).toBe(true);
    expect(isValidKey("2027-02-29")).toBe(false);
    expect(isValidKey("2027-13-01")).toBe(false);
    expect(isValidKey("hello")).toBe(false);
  });

  it("calendar math across boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(diffDays("2027-01-01", "2026-12-31")).toBe(1);
    expect(diffDays("2028-01-01", "2027-01-01")).toBe(365);
    expect(diffDays("2029-01-01", "2028-01-01")).toBe(366);
    expect(diffDays("2027-03-28", "2027-03-29")).toBe(-1);
  });

  it("leap years", () => {
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(2027)).toBe(false);
    expect(isLeapYear(2100)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(daysInYear(2028)).toBe(366);
    expect(daysInYear(2027)).toBe(365);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2027, 2)).toBe(28);
    expect(daysInMonth(2027, 12)).toBe(31);
  });

  it("yearKeys", () => {
    const k27 = yearKeys(2027);
    expect(k27).toHaveLength(365);
    expect(k27[0]).toBe("2027-01-01");
    expect(k27.at(-1)).toBe("2027-12-31");
    const k28 = yearKeys(2028);
    expect(k28).toHaveLength(366);
    expect(k28).toContain("2028-02-29");
    expect(k28[59]).toBe("2028-02-29");
  });

  it("weekday (Mon=0)", () => {
    expect(weekdayMon0("2027-01-01")).toBe(4); // Friday
    expect(weekdayMon0("2026-12-12")).toBe(5); // Saturday
    expect(weekdayMon0("2027-01-04")).toBe(0); // Monday
    expect(weekdayMon0("2027-01-03")).toBe(6); // Sunday
  });

  it("formatting", () => {
    expect(formatLong("2026-12-12")).toBe("Saturday, 12 December");
    expect(formatShort("2026-12-12")).toBe("Sat 12 Dec");
  });

  it("greeting by hour", () => {
    expect(greeting(5)).toBe("Good morning, Billy 🌤️");
    expect(greeting(11)).toBe("Good morning, Billy 🌤️");
    expect(greeting(12)).toBe("Good afternoon, Billy ☀️");
    expect(greeting(17)).toBe("Good evening, Billy 🌇");
    expect(greeting(20, "B")).toBe("Good evening, B 🌇");
    expect(greeting(21)).toBe("Hello, night owl 🌙");
    expect(greeting(4)).toBe("Hello, night owl 🌙");
  });
});

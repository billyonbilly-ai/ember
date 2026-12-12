import { describe, expect, it } from "vitest";
import {
  dayLevel, earnedPoints, levelFromPoints, levelInfo, LEVELS, maxPoints, scoreRatio,
} from "@/lib/scoring";
import { idsForPoints, rec, routine } from "./helpers";

describe("scoring", () => {
  it("seed routine is worth 20 points", () => {
    expect(maxPoints(routine)).toBe(20);
    expect(earnedPoints(routine, idsForPoints(20))).toBe(20);
    expect(earnedPoints(routine, ["wake", "writing", "nope"])).toBe(4);
  });

  it.each([
    [20, 4], [19, 3], [15, 3], [14, 2], [10, 2], [9, 1], [1, 1], [0, 0],
  ])("%i/20 -> level %i", (pts, level) => {
    expect(levelFromPoints(pts, 20)).toBe(level);
    expect(dayLevel(rec("2027-01-01", pts))).toBe(level);
  });

  it("handles float-unfriendly maxima exactly", () => {
    expect(levelFromPoints(3, 4)).toBe(3);
    expect(levelFromPoints(1, 2)).toBe(2);
  });

  it("empty routine / no record / missing max is level 0", () => {
    expect(levelFromPoints(0, 0)).toBe(0);
    expect(scoreRatio([], [])).toBe(0);
    expect(dayLevel(undefined)).toBe(0);
    expect(dayLevel({ date: "2027-01-01", items: [], done: [], updatedAt: 0 })).toBe(0);
  });

  it("ratio", () => {
    expect(scoreRatio(routine, idsForPoints(15))).toBe(0.75);
  });

  it("level info phrases", () => {
    expect(levelInfo(4)).toEqual({ level: 4, phrase: "Locked in", emoji: "💪🏼" });
    expect(LEVELS[0].phrase).toBe("Not good enough");
    expect(LEVELS[3].emoji).toBe("🔥");
    expect(LEVELS[2].phrase).toBe("Showing up");
    expect(LEVELS[1].emoji).toBe("🌱");
  });
});

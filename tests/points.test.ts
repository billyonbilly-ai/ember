import { describe, expect, it } from "vitest";
import { BLOCK_MINUTE_OPTIONS, blockWeight, formatDuration, makeBlock, seedRoutine } from "@/lib/seed";
import { levelFromPoints, maxPoints, percentDone } from "@/lib/scoring";
import { migrateState } from "@/lib/migrations";

describe("points model (1 point ≈ 30 minutes)", () => {
  it("blocks earn 2 points per hour of their time limit", () => {
    expect(blockWeight(30)).toBe(1);
    expect(blockWeight(60)).toBe(2);
    expect(blockWeight(90)).toBe(3);
    expect(blockWeight(120)).toBe(4);
    expect(blockWeight(240)).toBe(8);
    // Every offered time limit gives a whole number of points.
    for (const m of BLOCK_MINUTE_OPTIONS) expect(Number.isInteger(blockWeight(m))).toBe(true);
  });

  it("the seed routine is worth 23 points: 11 morning + 3 × 4", () => {
    const r = seedRoutine();
    expect(maxPoints(r)).toBe(23);
    for (const b of r.filter((i) => i.section === "day")) {
      expect(b).toMatchObject({ minutes: 120, weight: 4, note: "2 hrs" });
    }
  });

  it("level boundaries against 23 points", () => {
    expect(levelFromPoints(23, 23)).toBe(4);
    expect(levelFromPoints(22, 23)).toBe(3);
    expect(levelFromPoints(18, 23)).toBe(3); // 78%
    expect(levelFromPoints(17, 23)).toBe(2); // 73.9%
    expect(levelFromPoints(15, 23)).toBe(2); // full morning + one block
    expect(levelFromPoints(12, 23)).toBe(2); // 52%
    expect(levelFromPoints(11, 23)).toBe(1); // full morning alone: 47.8%
    expect(levelFromPoints(0, 23)).toBe(0);
  });

  it("formats durations", () => {
    expect(formatDuration(30)).toBe("30 min");
    expect(formatDuration(60)).toBe("1 hr");
    expect(formatDuration(90)).toBe("1½ hrs");
    expect(formatDuration(120)).toBe("2 hrs");
    expect(formatDuration(150)).toBe("2½ hrs");
  });

  it("makeBlock derives weight and note from minutes", () => {
    expect(makeBlock({ id: "x", label: "X", emoji: "✨", order: 0 }, 90)).toMatchObject({
      section: "day", minutes: 90, weight: 3, note: "1½ hrs",
    });
  });
});

describe("percentDone", () => {
  const r = seedRoutine();
  const morning = r.filter((i) => i.section === "morning").map((i) => i.id);
  const blocks = r.filter((i) => i.section === "day").map((i) => i.id);

  it("rounds down so it never disagrees with the level", () => {
    expect(percentDone(r, [])).toBe(0);
    expect(percentDone(r, morning)).toBe(47); // 11/23 = 47.8
    expect(percentDone(r, [...morning.slice(0, 10), ...blocks])).toBe(95); // 22/23 = 95.6
    expect(percentDone(r, [...morning, ...blocks])).toBe(100);
  });

  it("is 0 for an empty routine", () => {
    expect(percentDone([], [])).toBe(0);
  });
});

describe("migration v1 → v2", () => {
  const v1Block = { id: "writing", label: "Writing", emoji: "✍🏾", section: "day", weight: 3, order: 0, note: "2 hrs" };
  const v1Morning = { id: "wake", label: "Wake", emoji: "☀️", section: "morning", weight: 1, order: 0 };
  const v1 = {
    routine: [v1Morning, v1Block],
    days: {
      "2027-01-05": { date: "2027-01-05", items: [v1Morning, v1Block], done: ["writing"], updatedAt: 1 },
    },
    meta: { schemaVersion: 1, theme: "system", milestonesSeen: [], lastBackupAt: null, createdAt: 1 },
  };

  it("gives current blocks a time limit and the new weight", () => {
    const s = migrateState(v1, 1);
    expect(s.meta.schemaVersion).toBe(2);
    expect(s.routine.find((i) => i.id === "writing")).toMatchObject({ minutes: 120, weight: 4, note: "2 hrs" });
    expect(s.routine.find((i) => i.id === "wake")).toMatchObject({ weight: 1 });
    expect(s.routine.find((i) => i.id === "wake")).not.toHaveProperty("minutes");
  });

  it("never changes past days' snapshots or scores", () => {
    const s = migrateState(v1, 1);
    const day = s.days["2027-01-05"]!;
    expect(day.items.find((i) => i.id === "writing")).toMatchObject({ weight: 3 });
    expect(day.items.find((i) => i.id === "writing")).not.toHaveProperty("minutes");
    expect(percentDone(day.items, day.done)).toBe(75); // 3/4, same as before the upgrade
  });

  it("guesses minutes from the old weight when there's no note", () => {
    const noNote = { ...v1, routine: [{ ...v1Block, note: undefined, weight: 1.5 }] };
    expect(migrateState(noNote, 1).routine[0]).toMatchObject({ minutes: 60, weight: 2 });
  });
});

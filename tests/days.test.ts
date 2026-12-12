import { describe, expect, it } from "vitest";
import { applyRoutineToToday, canEditDay, isFuture, itemsForDay, sortItems, toggleItem } from "@/lib/days";
import { dayLevel } from "@/lib/scoring";
import { seedRoutine } from "@/lib/seed";
import type { RoutineItem } from "@/lib/types";

describe("days", () => {
  it("canEditDay: today and yesterday only", () => {
    expect(canEditDay("2027-03-10", "2027-03-10")).toBe(true);
    expect(canEditDay("2027-03-09", "2027-03-10")).toBe(true);
    expect(canEditDay("2026-12-31", "2027-01-01")).toBe(true);
    expect(canEditDay("2027-03-08", "2027-03-10")).toBe(false);
    expect(canEditDay("2027-03-11", "2027-03-10")).toBe(false);
  });

  it("isFuture", () => {
    expect(isFuture("2027-03-11", "2027-03-10")).toBe(true);
    expect(isFuture("2027-03-10", "2027-03-10")).toBe(false);
    expect(isFuture("2027-01-01", "2026-12-31")).toBe(true);
  });

  it("toggle on/off and snapshot on first touch", () => {
    const routine = seedRoutine();
    const r1 = toggleItem(undefined, "2027-03-10", routine, "writing", 100);
    expect(r1).toMatchObject({ date: "2027-03-10", done: ["writing"], updatedAt: 100 });
    expect(r1.items).toEqual(routine);
    expect(r1.items).not.toBe(routine);
    expect(r1.items[0]).not.toBe(routine[0]);
    const r2 = toggleItem(r1, "2027-03-10", routine, "wake", 200);
    expect(r2.done).toEqual(["writing", "wake"]);
    const r3 = toggleItem(r2, "2027-03-10", routine, "writing", 300);
    expect(r3.done).toEqual(["wake"]);
    expect(r1.done).toEqual(["writing"]); // immutable
  });

  it("ignores unknown item ids", () => {
    const routine = seedRoutine();
    const r1 = toggleItem(undefined, "2027-03-10", routine, "wake", 1);
    expect(toggleItem(r1, "2027-03-10", routine, "ghost", 2)).toBe(r1);
  });

  it("routine edited mid-year: past day unchanged, today follows edits", () => {
    const routine = seedRoutine();
    let past = toggleItem(undefined, "2027-03-01", routine, "writing", 1);
    past = toggleItem(past, "2027-03-01", routine, "tech", 1);
    past = toggleItem(past, "2027-03-01", routine, "music", 1);
    const pastLevelBefore = dayLevel(past);
    let today = toggleItem(undefined, "2027-06-01", routine, "writing", 2);
    today = toggleItem(today, "2027-06-01", routine, "tech", 2);

    // Edit: drop "tech", add "piano", change weight of writing.
    const edited: RoutineItem[] = routine
      .filter((i) => i.id !== "tech")
      .map((i) => (i.id === "writing" ? { ...i, weight: 5 } : i));
    edited.push({ id: "piano", label: "Piano", emoji: "🎹", section: "day", weight: 3, order: 9 });
    routine[0]!.label = "mutated"; // mutating the source must not leak into snapshots

    expect(dayLevel(past)).toBe(pastLevelBefore);
    expect(past.items.find((i) => i.id === "tech")).toBeDefined();
    expect(past.items[0]!.label).toBe("Wake");

    const updated = applyRoutineToToday(today, edited, 3)!;
    expect(updated.done).toEqual(["writing"]);
    expect(updated.items.map((i) => i.id)).toContain("piano");
    expect(updated.items.find((i) => i.id === "writing")!.weight).toBe(5);
    expect(updated.updatedAt).toBe(3);
    expect(applyRoutineToToday(undefined, edited, 3)).toBeUndefined();
  });

  it("itemsForDay prefers snapshot and sorts", () => {
    const routine = seedRoutine();
    const shuffled = [...routine].reverse();
    expect(itemsForDay(undefined, shuffled).map((i) => i.id)).toEqual(routine.map((i) => i.id));
    const rec = { date: "2027-01-01", items: shuffled.slice(0, 2), done: [], updatedAt: 0 };
    expect(itemsForDay(rec, routine).map((i) => i.id)).toEqual(["tech", "music"]);
    expect(sortItems(shuffled)[0]!.id).toBe("wake");
  });

  it("empty day scores 0", () => {
    const rec = toggleItem(undefined, "2027-01-01", [], "x", 0);
    expect(rec.items).toEqual([]);
    expect(dayLevel(rec)).toBe(0);
  });
});

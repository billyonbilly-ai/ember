import type { DayKey, DayRecord, RoutineItem } from "@/lib/types";
import { seedRoutine } from "@/lib/seed";

/**
 * A fixed 20-point fixture (11 morning items at 1pt + 3 blocks at 3pt) so the
 * logic tests don't depend on the seed's points model.
 */
export function fixtureRoutine(): RoutineItem[] {
  return seedRoutine().map((i) => (i.section === "day" ? { ...i, weight: 3 } : i));
}
export const routine: RoutineItem[] = fixtureRoutine();
const morningIds = routine.filter((i) => i.section === "morning").map((i) => i.id);
const blockIds = routine.filter((i) => i.section === "day").map((i) => i.id);

/** Done ids worth exactly `points` (0..20) against the fixture routine. */
export function idsForPoints(points: number): string[] {
  const out: string[] = [];
  let left = points;
  for (const id of blockIds) {
    if (left >= 3) {
      out.push(id);
      left -= 3;
    }
  }
  if (left > morningIds.length) throw new Error(`can't make ${points}`);
  out.push(...morningIds.slice(0, left));
  return out;
}

export function rec(date: DayKey, points: number): DayRecord {
  return { date, items: fixtureRoutine(), done: idsForPoints(points), updatedAt: 0 };
}

export function daysOf(entries: Array<[DayKey, number]>): Record<DayKey, DayRecord> {
  return Object.fromEntries(entries.map(([k, p]) => [k, rec(k, p)]));
}

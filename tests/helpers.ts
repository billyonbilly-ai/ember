import type { DayKey, DayRecord, RoutineItem } from "@/lib/types";
import { seedRoutine } from "@/lib/seed";

/** Seed routine: 11 morning items (1pt) + 3 blocks (3pt) = 20 points. */
export const routine: RoutineItem[] = seedRoutine();
const morningIds = routine.filter((i) => i.section === "morning").map((i) => i.id);
const blockIds = routine.filter((i) => i.section === "day").map((i) => i.id);

/** Done ids worth exactly `points` (0..20) against the seed routine. */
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
  return { date, items: seedRoutine(), done: idsForPoints(points), updatedAt: 0 };
}

export function daysOf(entries: Array<[DayKey, number]>): Record<DayKey, DayRecord> {
  return Object.fromEntries(entries.map(([k, p]) => [k, rec(k, p)]));
}

import { addDays, diffDays, isValidKey, parseKey } from "./dates";
import { dayLevel } from "./scoring";
import type { DayKey, DayRecord } from "./types";

/**
 * A day keeps the streak when at least one rest-of-day block (Writing, Tech,
 * Music…) is checked: the blocks are the real work, so a morning-only day
 * doesn't count. Morning items still count toward the day's level.
 * If that day's routine has no blocks at all, any checked item counts.
 */
export function dayCounts(record: DayRecord | undefined): boolean {
  if (!record) return false;
  const done = new Set(record.done);
  const blocks = record.items.filter((i) => i.section === "day");
  const pool = blocks.length > 0 ? blocks : record.items;
  return pool.some((i) => done.has(i.id));
}

function dayQualifies(days: Record<DayKey, DayRecord>, key: DayKey): boolean {
  return dayCounts(days[key]);
}

/**
 * Consecutive qualifying days ending today. If today has no block checked yet,
 * counts back from yesterday so the streak never looks broken mid-day.
 */
export function currentStreak(days: Record<DayKey, DayRecord>, today: DayKey): number {
  let cursor = dayQualifies(days, today) ? today : addDays(today, -1);
  let count = 0;
  while (dayQualifies(days, cursor)) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export function longestStreak(days: Record<DayKey, DayRecord>): number {
  const keys = Object.keys(days)
    .filter((k) => isValidKey(k) && dayQualifies(days, k))
    .sort();
  let best = 0;
  let run = 0;
  let prev: DayKey | null = null;
  for (const k of keys) {
    run = prev !== null && diffDays(k, prev) === 1 ? run + 1 : 1;
    if (run > best) best = run;
    prev = k;
  }
  return best;
}

export function lockedInCount(days: Record<DayKey, DayRecord>, year?: number): number {
  let n = 0;
  for (const [k, rec] of Object.entries(days)) {
    if (!isValidKey(k)) continue;
    if (year !== undefined && parseKey(k).y !== year) continue;
    if (dayLevel(rec) === 4) n++;
  }
  return n;
}

import { addDays, diffDays, isValidKey, parseKey } from "./dates";
import { dayLevel } from "./scoring";
import type { DayKey, DayRecord, Level } from "./types";

/**
 * Any logged day keeps the streak alive (Warming up or better). The level
 * still says how good the day was; the streak only rewards showing up at all.
 */
export function qualifies(level: Level): boolean {
  return level >= 1;
}

function dayQualifies(days: Record<DayKey, DayRecord>, key: DayKey): boolean {
  return qualifies(dayLevel(days[key]));
}

/**
 * Consecutive qualifying days ending today. If today doesn't qualify yet,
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

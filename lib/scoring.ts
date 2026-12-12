import type { DayRecord, Level, LevelInfo, RoutineItem } from "./types";

export const LEVELS: Record<Level, LevelInfo> = {
  4: { level: 4, phrase: "Locked in", emoji: "💪🏼" },
  3: { level: 3, phrase: "In the zone", emoji: "🔥" },
  2: { level: 2, phrase: "Showing up", emoji: "🌤️" },
  1: { level: 1, phrase: "Warming up", emoji: "🌱" },
  0: { level: 0, phrase: "Not good enough", emoji: "🫥" },
};

function weightOf(item: RoutineItem): number {
  const w = item.weight;
  return Number.isFinite(w) && w > 0 ? w : 0;
}

export function maxPoints(items: RoutineItem[]): number {
  return items.reduce((sum, it) => sum + weightOf(it), 0);
}

export function earnedPoints(items: RoutineItem[], done: string[]): number {
  const set = new Set(done);
  return items.reduce((sum, it) => (set.has(it.id) ? sum + weightOf(it) : sum), 0);
}

export function scoreRatio(items: RoutineItem[], done: string[]): number {
  const max = maxPoints(items);
  if (max <= 0) return 0;
  return Math.min(1, earnedPoints(items, done) / max);
}

/** Uses cross-multiplication so boundaries (e.g. exactly 75%) are exact. */
export function levelFromPoints(earned: number, max: number): Level {
  if (!(max > 0) || !(earned > 0)) return 0;
  if (earned >= max) return 4;
  if (earned * 4 >= max * 3) return 3;
  if (earned * 2 >= max) return 2;
  return 1;
}

export function dayLevel(record: DayRecord | undefined): Level {
  if (!record) return 0;
  return levelFromPoints(earnedPoints(record.items, record.done), maxPoints(record.items));
}

export function levelInfo(level: Level): LevelInfo {
  return LEVELS[level];
}

import type { RoutineItem } from "./types";

/*
 * Points model: 1 point ≈ 30 minutes of effort.
 * - Each morning habit is worth 1 point (most are 10–30 minute habits).
 * - Rest-of-day blocks earn 2 points per hour of their time limit, so a
 *   2-hour block is worth 4 points.
 * With the seed routine: 11 morning points + 3 × 4 block points = 23.
 */
export const MORNING_WEIGHT = 1;
export const POINTS_PER_HOUR = 2;
export const DEFAULT_BLOCK_MINUTES = 120;
/** Time limits offered for a block, in 30-minute steps. */
export const BLOCK_MINUTE_OPTIONS = [30, 60, 90, 120, 150, 180, 210, 240] as const;

export function blockWeight(minutes: number): number {
  return (minutes / 60) * POINTS_PER_HOUR;
}

/** 30 → "30 min", 60 → "1 hr", 90 → "1½ hrs", 120 → "2 hrs". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const whole = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hours = rest === 30 ? `${whole}½` : rest === 0 ? `${whole}` : `${(minutes / 60).toFixed(1)}`;
  return `${hours} ${minutes === 60 ? "hr" : "hrs"}`;
}

export function makeBlock(
  fields: Pick<RoutineItem, "id" | "label" | "emoji" | "order">,
  minutes: number = DEFAULT_BLOCK_MINUTES,
): RoutineItem {
  return { ...fields, section: "day", minutes, weight: blockWeight(minutes), note: formatDuration(minutes) };
}

const morning: Array<[string, string, string]> = [
  ["wake", "Wake", "☀️"],
  ["visualize", "Visualize the life you want", "🌌"],
  ["brush", "Brush + convenience", "🪥"],
  ["walk", "Walk", "🚶🏾"],
  ["read", "Read", "📖"],
  ["coffee", "Coffee + breakfast", "☕"],
  ["train", "Train", "🏋🏾"],
  ["shake", "Protein shake", "🥤"],
  ["shower", "Shower", "🚿"],
  ["eat", "Eat", "🍳"],
  ["learn", "Learn something", "🧠"],
];

const day: Array<[string, string, string]> = [
  ["writing", "Writing", "✍🏾"],
  ["tech", "Tech", "💻"],
  ["music", "Music production", "🎹"],
];

export function seedRoutine(): RoutineItem[] {
  return [
    ...morning.map(([id, label, emoji], order) => ({
      id, label, emoji, section: "morning" as const, weight: MORNING_WEIGHT, order,
    })),
    ...day.map(([id, label, emoji], order) => makeBlock({ id, label, emoji, order })),
  ];
}

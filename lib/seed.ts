import type { RoutineItem } from "./types";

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

export const MORNING_WEIGHT = 1;
export const BLOCK_WEIGHT = 3;

export function seedRoutine(): RoutineItem[] {
  return [
    ...morning.map(([id, label, emoji], order) => ({
      id, label, emoji, section: "morning" as const, weight: MORNING_WEIGHT, order,
    })),
    ...day.map(([id, label, emoji], order) => ({
      id, label, emoji, section: "day" as const, weight: BLOCK_WEIGHT, order, note: "2 hrs",
    })),
  ];
}

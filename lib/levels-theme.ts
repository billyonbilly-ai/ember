import type { Level } from "@/lib/types";

/** CSS colour for a level's fill. Level 0 is the empty-cell colour. */
export function levelVar(level: Level): string {
  return level === 0 ? "var(--empty)" : `var(--lvl-${level})`;
}

/**
 * Text colour to draw on top of `levelVar(level)`.
 * On lvl-3 (light theme) the contrast is ~3.5:1, so use it for emoji, glyphs
 * or large text only; lvl-4 passes 4.5:1 in both themes.
 */
export function levelTextVar(level: Level): string {
  return level >= 3 ? "var(--on-lvl)" : "var(--text)";
}

/**
 * Display-only copy of the level phrases (mirrors lib/scoring.ts LEVELS) so
 * presentational components can render without importing data logic.
 * Pages may pass the canonical phrase/emoji via props instead.
 */
export const LEVEL_DISPLAY: Record<Level, { emoji: string; phrase: string }> = {
  4: { emoji: "💪🏼", phrase: "Locked in" },
  3: { emoji: "🔥", phrase: "In the zone" },
  2: { emoji: "🌤️", phrase: "Showing up" },
  1: { emoji: "🌱", phrase: "Warming up" },
  0: { emoji: "🫥", phrase: "Not good enough" },
};

export const LEVELS_ASC: readonly Level[] = [0, 1, 2, 3, 4];

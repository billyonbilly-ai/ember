/** A local calendar date in the app's timezone, formatted YYYY-MM-DD. Never derived from UTC. */
export type DayKey = string;

export type Section = "morning" | "day";

export interface RoutineItem {
  id: string;
  label: string;
  emoji: string;
  section: Section;
  /** Points: morning items 1, rest-of-day blocks 3. */
  weight: number;
  /** Sort order within its section. */
  order: number;
  /** Optional short note, e.g. "2 hrs" (derived from `minutes` for blocks). */
  note?: string;
  /** Time limit for a rest-of-day block, in minutes. Its weight is derived from this. */
  minutes?: number;
}

export interface DayRecord {
  date: DayKey;
  /** Snapshot of the routine taken when this day was first touched. */
  items: RoutineItem[];
  /** Ids (from `items`) that were completed. */
  done: string[];
  updatedAt: number;
}

export type ThemePref = "light" | "dark" | "system";

export interface Meta {
  schemaVersion: number;
  theme: ThemePref;
  /** Milestone ids already shown (e.g. "streak-7", "locked-30"). */
  milestonesSeen: string[];
  /** Epoch ms of the last export, or null. */
  lastBackupAt: number | null;
  /** Epoch ms of first launch. */
  createdAt: number;
}

export interface AppState {
  routine: RoutineItem[];
  /** All touched days, keyed by DayKey. */
  days: Record<DayKey, DayRecord>;
  meta: Meta;
}

/** 0 = empty, 4 = locked in. */
export type Level = 0 | 1 | 2 | 3 | 4;

export interface LevelInfo {
  level: Level;
  phrase: string;
  emoji: string;
}

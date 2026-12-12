import { CURRENT_SCHEMA_VERSION, DataError, migrateState } from "./migrations";
import type { AppState, DayKey, DayRecord, Meta, RoutineItem } from "./types";

export const APP_ID = "ember";
/** Backups made before the app was renamed from "2027" to Ember. */
export const LEGACY_APP_ID = "2027";

export interface ExportFile {
  /** "ember"; files from before the rename say "2027" and still import. */
  app: typeof APP_ID;
  schemaVersion: number;
  exportedAt: string;
  routine: RoutineItem[];
  days: Record<DayKey, DayRecord>;
  meta: Meta;
}

export function buildExport(state: AppState, now: Date): ExportFile {
  return {
    app: APP_ID,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    routine: structuredClone(state.routine),
    days: structuredClone(state.days),
    meta: structuredClone(state.meta),
  };
}

export function serializeExport(file: ExportFile): string {
  return JSON.stringify(file, null, 2);
}

/** Suggested download filename, e.g. "ember-backup-2027-03-14.json". */
export function exportFilename(day: DayKey): string {
  return `ember-backup-${day}.json`;
}

export type ImportResult =
  | { ok: true; state: AppState; summary: { days: number; items: number } }
  | { ok: false; error: string };

export function parseImport(text: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid JSON. Pick a backup exported from Ember." };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, error: "That doesn't look like an Ember backup." };
  }
  const file = raw as Record<string, unknown>;
  if (file.app !== APP_ID && file.app !== LEGACY_APP_ID) {
    return { ok: false, error: "That doesn't look like an Ember backup." };
  }
  const version = typeof file.schemaVersion === "number" ? file.schemaVersion : 0;
  try {
    const state = migrateState(
      { routine: file.routine, days: file.days, meta: file.meta },
      version,
    );
    return {
      ok: true,
      state,
      summary: { days: Object.keys(state.days).length, items: state.routine.length },
    };
  } catch (e) {
    const msg = e instanceof DataError ? e.message : "Something in that backup couldn't be read.";
    return { ok: false, error: `Couldn't import: ${msg}` };
  }
}

/** Whole days since the last backup, or null if never backed up. */
export function daysSinceBackup(lastBackupAt: number | null, now: number): number | null {
  if (lastBackupAt === null) return null;
  return Math.max(0, Math.floor((now - lastBackupAt) / 86_400_000));
}

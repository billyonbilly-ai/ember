import { CURRENT_SCHEMA_VERSION, DataError, migrateState } from "./migrations";
import type { AppState, DayKey, DayRecord, Meta, RoutineItem } from "./types";

export interface ExportFile {
  app: "2027";
  schemaVersion: number;
  exportedAt: string;
  routine: RoutineItem[];
  days: Record<DayKey, DayRecord>;
  meta: Meta;
}

export function buildExport(state: AppState, now: Date): ExportFile {
  return {
    app: "2027",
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

/** Suggested download filename, e.g. "2027-backup-2027-03-14.json". */
export function exportFilename(day: DayKey): string {
  return `2027-backup-${day}.json`;
}

export type ImportResult =
  | { ok: true; state: AppState; summary: { days: number; items: number } }
  | { ok: false; error: string };

export function parseImport(text: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid JSON. Pick a backup exported from 2027." };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, error: "That doesn't look like a 2027 backup." };
  }
  const file = raw as Record<string, unknown>;
  if (file.app !== "2027") {
    return { ok: false, error: "That doesn't look like a 2027 backup." };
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

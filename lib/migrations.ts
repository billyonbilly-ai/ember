import { isValidKey } from "./dates";
import { blockWeight, DEFAULT_BLOCK_MINUTES, formatDuration } from "./seed";
import type { AppState, DayRecord, Meta, RoutineItem, Section, ThemePref } from "./types";

export const CURRENT_SCHEMA_VERSION = 2;

/** Thrown when stored or imported data can't be turned into a valid AppState. */
export class DataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DataError";
  }
}

type Loose = Record<string, unknown>;

interface Migration {
  /** Version this step upgrades *from*; it produces `from + 1`. */
  from: number;
  run(state: Loose, now: number): Loose;
}

function isObj(v: unknown): v is Loose {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const THEMES: ThemePref[] = ["light", "dark", "system"];

export function defaultMeta(now: number): Meta {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    theme: "system",
    milestonesSeen: [],
    lastBackupAt: null,
    createdAt: now,
  };
}

function fillItems(raw: unknown): unknown {
  if (!Array.isArray(raw)) return raw;
  const counters: Record<string, number> = {};
  return raw.map((it) => {
    if (!isObj(it)) return it;
    const section: unknown = it.section === "day" || it.section === "morning" ? it.section : "morning";
    const key = String(section);
    const idx = counters[key] ?? 0;
    counters[key] = idx + 1;
    const out: Loose = {
      ...it,
      section,
      weight: typeof it.weight === "number" ? it.weight : section === "day" ? 3 : 1,
      order: typeof it.order === "number" ? it.order : idx,
      emoji: typeof it.emoji === "string" ? it.emoji : "•",
    };
    if (out.note === undefined || out.note === null) delete out.note;
    return out;
  });
}

/** Best guess at a v1 block's time limit: its "2 hrs" note, else its old 3-points-per-2-hours weight. */
function guessMinutes(it: Loose): number {
  if (typeof it.minutes === "number" && it.minutes > 0) return it.minutes;
  const m = typeof it.note === "string" ? /(\d+(?:\.\d+)?)\s*h/i.exec(it.note) : null;
  if (m) return Math.round((Number(m[1]) * 60) / 30) * 30 || DEFAULT_BLOCK_MINUTES;
  if (typeof it.weight === "number" && it.weight > 0) return Math.max(30, Math.round((it.weight / 1.5) * 2) * 30);
  return DEFAULT_BLOCK_MINUTES;
}

/** Ordered list: each step upgrades `from` → `from + 1`. Bump CURRENT_SCHEMA_VERSION with each new step. */
const MIGRATIONS: Migration[] = [
  {
    // v0 (pre-release): items might lack weight/order/emoji, days might lack
    // date/done/items/updatedAt, meta might be partial or missing.
    from: 0,
    run(state, now) {
      const routine = fillItems(state.routine ?? []);
      const days: Loose = {};
      if (isObj(state.days)) {
        for (const [k, d] of Object.entries(state.days)) {
          if (!isObj(d)) {
            days[k] = d;
            continue;
          }
          days[k] = {
            ...d,
            date: typeof d.date === "string" ? d.date : k,
            items: d.items === undefined ? fillItems(structuredClone(routine)) : fillItems(d.items),
            done: d.done === undefined ? [] : d.done,
            updatedAt: typeof d.updatedAt === "number" ? d.updatedAt : 0,
          };
        }
      }
      const m = isObj(state.meta) ? state.meta : {};
      const meta: Loose = {
        ...defaultMeta(now),
        ...m,
        schemaVersion: 1,
      };
      return { ...state, routine, days: state.days === undefined || isObj(state.days) ? days : state.days, meta };
    },
  },
  {
    // v1 → v2: blocks get a time limit (`minutes`) and earn 2 points per hour.
    // Only the current routine changes; past days keep their snapshots (and scores) untouched.
    from: 1,
    run(state) {
      const routine = Array.isArray(state.routine)
        ? state.routine.map((it: unknown) => {
            if (!isObj(it) || it.section !== "day") return it;
            const minutes = guessMinutes(it);
            return { ...it, minutes, weight: blockWeight(minutes), note: formatDuration(minutes) };
          })
        : state.routine;
      const meta = isObj(state.meta) ? { ...state.meta, schemaVersion: 2 } : state.meta;
      return { ...state, routine, meta };
    },
  },
];

function validateItem(v: unknown, where: string): RoutineItem {
  if (!isObj(v)) throw new DataError(`${where}: a routine item isn't readable.`);
  const { id, label, emoji, section, weight, order, note, minutes } = v;
  if (typeof id !== "string" || id === "") throw new DataError(`${where}: a routine item is missing its id.`);
  if (typeof label !== "string") throw new DataError(`${where}: item "${id}" is missing its name.`);
  if (typeof emoji !== "string") throw new DataError(`${where}: item "${id}" is missing its emoji.`);
  if (section !== "morning" && section !== "day")
    throw new DataError(`${where}: item "${id}" has an unknown section.`);
  if (typeof weight !== "number" || !Number.isFinite(weight) || weight < 0)
    throw new DataError(`${where}: item "${id}" has an invalid weight.`);
  if (typeof order !== "number" || !Number.isFinite(order))
    throw new DataError(`${where}: item "${id}" has an invalid order.`);
  if (note !== undefined && typeof note !== "string")
    throw new DataError(`${where}: item "${id}" has an invalid note.`);
  if (minutes !== undefined && (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes <= 0))
    throw new DataError(`${where}: item "${id}" has an invalid time limit.`);
  const item: RoutineItem = { id, label, emoji, section: section as Section, weight, order };
  if (note !== undefined) item.note = note;
  if (minutes !== undefined) item.minutes = minutes;
  return item;
}

function validateItems(v: unknown, where: string): RoutineItem[] {
  if (!Array.isArray(v)) throw new DataError(`${where} isn't a list of items.`);
  return v.map((it) => validateItem(it, where));
}

function validateDay(key: string, v: unknown): DayRecord {
  if (!isValidKey(key)) throw new DataError(`"${key}" isn't a valid date (expected YYYY-MM-DD).`);
  const where = `Day ${key}`;
  if (!isObj(v)) throw new DataError(`${where} isn't readable.`);
  if (v.date !== key) throw new DataError(`${where} has a mismatched date.`);
  const items = validateItems(v.items, where);
  if (!Array.isArray(v.done) || !v.done.every((d) => typeof d === "string"))
    throw new DataError(`${where} has an invalid list of completed items.`);
  if (typeof v.updatedAt !== "number" || !Number.isFinite(v.updatedAt))
    throw new DataError(`${where} has an invalid timestamp.`);
  const ids = new Set(items.map((i) => i.id));
  const done = [...new Set(v.done as string[])].filter((d) => ids.has(d));
  return { date: key, items, done, updatedAt: v.updatedAt };
}

function validateMeta(v: unknown): Meta {
  if (!isObj(v)) throw new DataError("Settings are missing.");
  const { theme, milestonesSeen, lastBackupAt, createdAt } = v;
  if (!THEMES.includes(theme as ThemePref)) throw new DataError("The theme setting isn't recognised.");
  if (!Array.isArray(milestonesSeen) || !milestonesSeen.every((s) => typeof s === "string"))
    throw new DataError("The milestones list isn't readable.");
  if (lastBackupAt !== null && (typeof lastBackupAt !== "number" || !Number.isFinite(lastBackupAt)))
    throw new DataError("The last backup time isn't readable.");
  if (typeof createdAt !== "number" || !Number.isFinite(createdAt))
    throw new DataError("The created-at time isn't readable.");
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    theme: theme as ThemePref,
    milestonesSeen: [...milestonesSeen] as string[],
    lastBackupAt: lastBackupAt as number | null,
    createdAt,
  };
}

/** Strictly validates a current-version state, returning a clean copy. Throws DataError. */
export function validateState(raw: unknown): AppState {
  if (!isObj(raw)) throw new DataError("The data isn't readable.");
  const routine = validateItems(raw.routine, "The routine");
  if (!isObj(raw.days)) throw new DataError("The list of days isn't readable.");
  const days: Record<string, DayRecord> = {};
  for (const [k, d] of Object.entries(raw.days)) days[k] = validateDay(k, d);
  return { routine, days, meta: validateMeta(raw.meta) };
}

/**
 * Upgrades `raw` (shaped like `{ routine, days, meta }` at `fromVersion`) to the
 * current schema, then validates it. Throws DataError with a friendly message.
 */
export function migrateState(raw: unknown, fromVersion: number, now: number = Date.now()): AppState {
  if (!isObj(raw)) throw new DataError("The data isn't readable.");
  if (!Number.isInteger(fromVersion) || fromVersion < 0)
    throw new DataError("The data has an unknown version.");
  if (fromVersion > CURRENT_SCHEMA_VERSION)
    throw new DataError("This backup was made by a newer version of Ember. Please update the app first.");
  let state: Loose = structuredClone(raw);
  for (let v = fromVersion; v < CURRENT_SCHEMA_VERSION; v++) {
    const step = MIGRATIONS.find((m) => m.from === v);
    if (!step) throw new DataError(`No upgrade path from version ${v}.`);
    state = step.run(state, now);
  }
  return validateState(state);
}

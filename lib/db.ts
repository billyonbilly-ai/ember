import { createStore, del, entries, promisifyRequest, set, setMany, type UseStore } from "idb-keyval";
import { CURRENT_SCHEMA_VERSION, defaultMeta, migrateState } from "./migrations";
import { seedRoutine } from "./seed";
import type { AppState, DayKey, DayRecord, Meta, RoutineItem } from "./types";

/** Kept as "2027-db" (the app's original name): renaming it would orphan existing data. */
const DB_NAME = "2027-db";
const STORE_NAME = "kv";
const DAY_PREFIX = "day:";

let store: UseStore | null = null;

/** Lazily created so nothing touches indexedDB at import time (SSR-safe). */
function kv(): UseStore {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB is not available in this environment.");
  }
  store ??= createStore(DB_NAME, STORE_NAME);
  return store;
}

export const dayStorageKey = (key: DayKey): string => `${DAY_PREFIX}${key}`;

function stateEntries(state: AppState): [IDBValidKey, unknown][] {
  return [
    ["routine", state.routine],
    ["meta", state.meta],
    ...Object.values(state.days).map((d): [IDBValidKey, unknown] => [dayStorageKey(d.date), d]),
  ];
}

/** Loads everything; seeds on first run and runs migrations if needed. */
export async function loadState(now: number = Date.now()): Promise<AppState> {
  const all = await entries<IDBValidKey, unknown>(kv());
  let routine: unknown;
  let meta: unknown;
  const days: Record<string, unknown> = {};
  for (const [k, v] of all) {
    if (k === "routine") routine = v;
    else if (k === "meta") meta = v;
    else if (typeof k === "string" && k.startsWith(DAY_PREFIX)) days[k.slice(DAY_PREFIX.length)] = v;
  }

  if (routine === undefined && meta === undefined && Object.keys(days).length === 0) {
    const fresh: AppState = { routine: seedRoutine(), days: {}, meta: defaultMeta(now) };
    await setMany(stateEntries(fresh), kv());
    return fresh;
  }

  const version =
    typeof meta === "object" && meta !== null && typeof (meta as Meta).schemaVersion === "number"
      ? (meta as Meta).schemaVersion
      : 0;
  const state = migrateState({ routine: routine ?? seedRoutine(), days, meta }, version, now);
  if (version !== CURRENT_SCHEMA_VERSION) await replaceState(state);
  return state;
}

export async function saveRoutine(routine: RoutineItem[]): Promise<void> {
  await set("routine", routine, kv());
}

export async function saveDay(record: DayRecord): Promise<void> {
  await set(dayStorageKey(record.date), record, kv());
}

export async function deleteDay(key: DayKey): Promise<void> {
  await del(dayStorageKey(key), kv());
}

export async function saveMeta(meta: Meta): Promise<void> {
  await set("meta", meta, kv());
}

/** Clears and rewrites everything in a single readwrite transaction (atomic). */
export async function replaceState(state: AppState): Promise<void> {
  const items = stateEntries(state);
  await kv()("readwrite", (s) => {
    s.clear();
    for (const [k, v] of items) s.put(v, k);
    return promisifyRequest(s.transaction);
  });
}

export async function clearAll(): Promise<void> {
  await kv()("readwrite", (s) => {
    s.clear();
    return promisifyRequest(s.transaction);
  });
}

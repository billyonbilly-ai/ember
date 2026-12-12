import { diffDays } from "./dates";
import type { DayKey, DayRecord, RoutineItem } from "./types";

const SECTION_ORDER: Record<string, number> = { morning: 0, day: 1 };

export function sortItems(items: RoutineItem[]): RoutineItem[] {
  return [...items].sort(
    (a, b) =>
      (SECTION_ORDER[a.section] ?? 2) - (SECTION_ORDER[b.section] ?? 2) || a.order - b.order,
  );
}

export function cloneItems(items: RoutineItem[]): RoutineItem[] {
  return items.map((it) => ({ ...it }));
}

/** Today or yesterday only. */
export function canEditDay(key: DayKey, today: DayKey): boolean {
  const d = diffDays(today, key);
  return d === 0 || d === 1;
}

export function isFuture(key: DayKey, today: DayKey): boolean {
  return diffDays(key, today) > 0;
}

export function itemsForDay(record: DayRecord | undefined, routine: RoutineItem[]): RoutineItem[] {
  return sortItems(record ? record.items : routine);
}

/** Toggles an item; snapshots (deep copies) the routine the first time a day is touched. */
export function toggleItem(
  record: DayRecord | undefined,
  key: DayKey,
  routine: RoutineItem[],
  itemId: string,
  now: number,
): DayRecord {
  const base: DayRecord = record ?? { date: key, items: cloneItems(routine), done: [], updatedAt: now };
  if (!base.items.some((it) => it.id === itemId)) {
    return record ? record : base;
  }
  const done = base.done.includes(itemId)
    ? base.done.filter((id) => id !== itemId)
    : [...base.done, itemId];
  return { ...base, items: base.items, done, updatedAt: now };
}

/** Today's record follows routine edits, keeping done ids that still exist. */
export function applyRoutineToToday(
  record: DayRecord | undefined,
  routine: RoutineItem[],
  now: number,
): DayRecord | undefined {
  if (!record) return undefined;
  const ids = new Set(routine.map((it) => it.id));
  return {
    ...record,
    items: cloneItems(routine),
    done: record.done.filter((id) => ids.has(id)),
    updatedAt: now,
  };
}

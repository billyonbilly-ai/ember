import { APP_TZ, dateKey, parseKey } from "./dates";
import type { AppState, DayKey } from "./types";

/** The first year the app shows. It started in the last weeks of 2026. */
export const FIRST_YEAR = 2026;

/**
 * The day tracking began: the first launch, or the earliest logged day if an
 * import reaches further back. Days before it aren't "missed"; they just
 * hadn't started yet.
 */
export function trackingStart(state: AppState, tz: string = APP_TZ): DayKey {
  let start = dateKey(new Date(state.meta.createdAt), tz);
  for (const key of Object.keys(state.days)) if (key < start) start = key;
  return start;
}

/** Years that can be browsed, oldest first: FIRST_YEAR up to the current year (and any year with data). */
export function browsableYears(state: AppState, today: DayKey): number[] {
  const first = Math.min(FIRST_YEAR, parseKey(trackingStart(state)).y);
  const last = Math.max(parseKey(today).y, first);
  const years: number[] = [];
  for (let y = first; y <= last; y++) years.push(y);
  return years;
}

/** Only the records that fall inside `year`. */
export function daysInYearOf<T>(days: Record<DayKey, T>, year: number): Record<DayKey, T> {
  const prefix = `${year}-`;
  return Object.fromEntries(Object.entries(days).filter(([k]) => k.startsWith(prefix)));
}

import type { DayKey } from "./types";

export const APP_TZ = "Africa/Lagos";

export const MONTH_NAMES: string[] = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const WEEKDAY_NAMES: string[] = [
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
];

const KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const hourFormatters = new Map<string, Intl.DateTimeFormat>();

function dateFormatter(tz: string): Intl.DateTimeFormat {
  let f = dateFormatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dateFormatters.set(tz, f);
  }
  return f;
}

function hourFormatter(tz: string): Intl.DateTimeFormat {
  let f = hourFormatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" });
    hourFormatters.set(tz, f);
  }
  return f;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function makeKey(y: number, m: number, d: number): DayKey {
  return `${String(y).padStart(4, "0")}-${pad2(m)}-${pad2(d)}`;
}

/** Local calendar date of `date` in `tz`, as YYYY-MM-DD. */
export function dateKey(date: Date, tz: string = APP_TZ): DayKey {
  const parts = dateFormatter(tz).formatToParts(date);
  let y = "", m = "", d = "";
  for (const p of parts) {
    if (p.type === "year") y = p.value;
    else if (p.type === "month") m = p.value;
    else if (p.type === "day") d = p.value;
  }
  return `${y}-${m}-${d}`;
}

export function todayKey(now: Date = new Date(), tz: string = APP_TZ): DayKey {
  return dateKey(now, tz);
}

/** True if `key` is a well-formed, real calendar date (YYYY-MM-DD). */
export function isValidKey(key: unknown): key is DayKey {
  if (typeof key !== "string") return false;
  const match = KEY_RE.exec(key);
  if (!match) return false;
  const y = Number(match[1]), m = Number(match[2]), d = Number(match[3]);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function parseKey(key: DayKey): { y: number; m: number; d: number } {
  const match = KEY_RE.exec(key);
  if (!match) throw new Error(`Invalid day key: ${key}`);
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

function toUtcMs(key: DayKey): number {
  const { y, m, d } = parseKey(key);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): DayKey {
  const dt = new Date(ms);
  return makeKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

const DAY_MS = 86_400_000;

export function addDays(key: DayKey, n: number): DayKey {
  return fromUtcMs(toUtcMs(key) + n * DAY_MS);
}

/** a - b, in whole days. */
export function diffDays(a: DayKey, b: DayKey): number {
  return Math.round((toUtcMs(a) - toUtcMs(b)) / DAY_MS);
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInYear(y: number): number {
  return isLeapYear(y) ? 366 : 365;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function yearKeys(y: number): DayKey[] {
  const out: DayKey[] = [];
  for (let m = 1; m <= 12; m++) {
    const n = daysInMonth(y, m);
    for (let d = 1; d <= n; d++) out.push(makeKey(y, m, d));
  }
  return out;
}

/** Monday = 0 … Sunday = 6. */
export function weekdayMon0(key: DayKey): number {
  const sun0 = new Date(toUtcMs(key)).getUTCDay();
  return (sun0 + 6) % 7;
}

export function hourIn(now: Date, tz: string = APP_TZ): number {
  const parts = hourFormatter(tz).formatToParts(now);
  const h = parts.find((p) => p.type === "hour")?.value ?? "0";
  return Number(h) % 24;
}

/** "Saturday, 12 December" */
export function formatLong(key: DayKey): string {
  const { m, d } = parseKey(key);
  return `${WEEKDAY_NAMES[weekdayMon0(key)]}, ${d} ${MONTH_NAMES[m - 1]}`;
}

/** "Sat 12 Dec" */
export function formatShort(key: DayKey): string {
  const { m, d } = parseKey(key);
  const wd = (WEEKDAY_NAMES[weekdayMon0(key)] ?? "").slice(0, 3);
  const mon = (MONTH_NAMES[m - 1] ?? "").slice(0, 3);
  return `${wd} ${d} ${mon}`;
}

export function greeting(hour: number, name: string = "Billy"): string {
  if (hour >= 5 && hour <= 11) return `Good morning, ${name} 🌤️`;
  if (hour >= 12 && hour <= 16) return `Good afternoon, ${name} ☀️`;
  if (hour >= 17 && hour <= 20) return `Good evening, ${name} 🌇`;
  return "Hello, night owl 🌙";
}

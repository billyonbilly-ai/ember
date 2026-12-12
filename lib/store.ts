/**
 * Client-side app store: module-level state + listeners, exposed to React via
 * useSyncExternalStore. Lazy: nothing touches IndexedDB/window until the first
 * subscription in the browser. Do not import from server components.
 */
import { useSyncExternalStore } from "react";
import * as db from "./db";
import { todayKey } from "./dates";
import { applyRoutineToToday, canEditDay, toggleItem } from "./days";
import { reachedIds } from "./milestones";
import { defaultMeta } from "./migrations";
import { seedRoutine } from "./seed";
import { currentStreak, lockedInCount } from "./streaks";
import type { AppState, DayKey, RoutineItem, ThemePref } from "./types";

/** Kept as "2027-theme" (the app's original name) so existing installs keep their theme. */
export const THEME_STORAGE_KEY = "2027-theme";
export const THEME_COLORS = { light: "#F7F1E8", dark: "#1F1F1F" } as const;

const isBrowser = typeof window !== "undefined";

let state: AppState | null = null;
let loadError: string | null = null;
let initPromise: Promise<AppState> | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const l of listeners) l();
}

function setState(next: AppState): void {
  state = next;
  notify();
}

/* ------------------------------------------------------------------ theme */

const DARK_QUERY = "(prefers-color-scheme: dark)";

export function resolveTheme(pref: ThemePref): "light" | "dark" {
  if (pref !== "system") return pref;
  return isBrowser && window.matchMedia?.(DARK_QUERY).matches ? "dark" : "light";
}

function applyTheme(pref: ThemePref): void {
  if (!isBrowser) return;
  const resolved = resolveTheme(pref);
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    if (pref === "system") {
      const media = m.getAttribute("media") ?? "";
      m.content = media.includes("dark") ? THEME_COLORS.dark : THEME_COLORS.light;
    } else {
      m.content = THEME_COLORS[resolved];
    }
  });
}

function mirrorTheme(pref: ThemePref): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Private mode / storage disabled: the IndexedDB copy is the source of truth.
  }
}

function watchSystemTheme(): void {
  const mq = window.matchMedia?.(DARK_QUERY);
  mq?.addEventListener?.("change", () => {
    if (state?.meta.theme === "system") applyTheme("system");
  });
}

/* ------------------------------------------------------------------- init */

function requestPersistence(): void {
  try {
    void navigator.storage?.persist?.().catch(() => {});
  } catch {
    // ignore
  }
}

function init(): Promise<AppState> {
  initPromise ??= (async () => {
    requestPersistence();
    watchSystemTheme();
    try {
      let loaded = await db.loadState();
      // Today always follows the current routine (e.g. after a points-model migration).
      // Past days are never touched.
      const today = todayKey();
      const synced = applyRoutineToToday(loaded.days[today], loaded.routine, Date.now());
      if (synced && JSON.stringify(synced.items) !== JSON.stringify(loaded.days[today]?.items)) {
        await db.saveDay(synced);
        loaded = { ...loaded, days: { ...loaded.days, [today]: synced } };
      }
      mirrorTheme(loaded.meta.theme);
      applyTheme(loaded.meta.theme);
      loadError = null;
      setState(loaded);
      return loaded;
    } catch (e) {
      loadError = e instanceof Error ? e.message : "Couldn't open your saved data.";
      notify();
      initPromise = null; // allow a retry on the next subscription/action
      throw e;
    }
  })();
  return initPromise;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (isBrowser && !state && !initPromise) void init().catch(() => {});
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = (): AppState | null => state;
const getServerSnapshot = (): AppState | null => null;
const getErrorSnapshot = (): string | null => loadError;
const getServerError = (): string | null => null;

/** Null while loading (and always on the server). */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** A friendly message if loading from IndexedDB failed, else null. */
export function useLoadError(): string | null {
  return useSyncExternalStore(subscribe, getErrorSnapshot, getServerError);
}

/* ------------------------------------------------------------------ today */

function subscribeToday(cb: () => void): () => void {
  const id = window.setInterval(cb, 30_000);
  const onVis = () => {
    if (document.visibilityState === "visible") cb();
  };
  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("focus", cb);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", onVis);
    window.removeEventListener("focus", cb);
  };
}

const getTodaySnapshot = (): DayKey => todayKey();
const getTodayServerSnapshot = (): DayKey | null => null;

/** Today's key in Africa/Lagos; null on the server. Rolls over at local midnight. */
export function useToday(): DayKey | null {
  return useSyncExternalStore(subscribeToday, getTodaySnapshot, getTodayServerSnapshot);
}

/* ---------------------------------------------------------------- actions */

let queue: Promise<unknown> = Promise.resolve();

/** Serialises actions so each one sees the result of the previous. */
function run(fn: (s: AppState) => Promise<AppState | void>): Promise<void> {
  const next = queue.then(async () => {
    const s = state ?? (await init());
    const result = await fn(s);
    if (result) setState(result);
  });
  queue = next.catch(() => {});
  return next;
}

export const actions = {
  toggle(day: DayKey, itemId: string): Promise<void> {
    return run(async (s) => {
      if (!canEditDay(day, todayKey())) return;
      const rec = toggleItem(s.days[day], day, s.routine, itemId, Date.now());
      const next = { ...s, days: { ...s.days, [day]: rec } };
      // Optimistic: show the check instantly, then persist.
      setState(next);
      await db.saveDay(rec);
      return next;
    });
  },

  setRoutine(items: RoutineItem[]): Promise<void> {
    return run(async (s) => {
      const routine = items.map((it) => ({ ...it }));
      await db.saveRoutine(routine);
      const today = todayKey();
      const rec = applyRoutineToToday(s.days[today], routine, Date.now());
      if (rec) await db.saveDay(rec);
      return { ...s, routine, days: rec ? { ...s.days, [today]: rec } : s.days };
    });
  },

  setTheme(theme: ThemePref): Promise<void> {
    // Apply immediately for responsiveness; persistence follows.
    mirrorTheme(theme);
    applyTheme(theme);
    return run(async (s) => {
      const meta = { ...s.meta, theme };
      await db.saveMeta(meta);
      return { ...s, meta };
    });
  },

  /** Marks `id` seen plus every milestone already reached, so lower ones don't trickle out later. */
  markMilestoneSeen(id: string): Promise<void> {
    return run(async (s) => {
      const reached = reachedIds(currentStreak(s.days, todayKey()), lockedInCount(s.days));
      const seen = [...new Set([...s.meta.milestonesSeen, id, ...reached])];
      if (seen.length === s.meta.milestonesSeen.length) return;
      const meta = { ...s.meta, milestonesSeen: seen };
      await db.saveMeta(meta);
      return { ...s, meta };
    });
  },

  markBackedUp(at: number = Date.now()): Promise<void> {
    return run(async (s) => {
      const meta = { ...s.meta, lastBackupAt: at };
      await db.saveMeta(meta);
      return { ...s, meta };
    });
  },

  importState(next: AppState): Promise<void> {
    return run(async () => {
      await db.replaceState(next);
      mirrorTheme(next.meta.theme);
      applyTheme(next.meta.theme);
      return next;
    });
  },

  /** Wipes everything and starts fresh with the seed routine. */
  clearAll(): Promise<void> {
    return run(async () => {
      const fresh: AppState = { routine: seedRoutine(), days: {}, meta: defaultMeta(Date.now()) };
      await db.replaceState(fresh);
      mirrorTheme(fresh.meta.theme);
      applyTheme(fresh.meta.theme);
      return fresh;
    });
  },
};

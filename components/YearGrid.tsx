"use client";

import { useEffect, useRef, useState } from "react";
import type { DayKey, Level } from "@/lib/types";
import { LEVEL_DISPLAY, levelVar } from "@/lib/levels-theme";

export interface YearGridProps {
  year: number;
  /** Today's key in the app timezone (passed in; never computed during render). */
  today: DayKey;
  levels: Record<DayKey, Level>;
  /** First tracked day. Earlier days hadn't started yet: shown faded, not tappable. */
  start?: DayKey;
  /** Called when the small note above a day is tapped: open the full day view. */
  onSelect: (key: DayKey) => void;
  /** What the note above a tapped day says: level emoji, phrase and % of the routine done. */
  describe: (key: DayKey) => { emoji: string; phrase: string; percent: number };
  /** Optional phrase override per level for accessible labels. */
  phrases?: Partial<Record<Level, string>>;
}

/* ---- private calendar helpers (UTC math on YYYY-MM-DD; no timezone involved) ---- */

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}
function keyOf(y: number, m: number, d: number): DayKey {
  return `${y}-${pad(m)}-${pad(d)}`;
}
function daysIn(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
/** Monday = 0 … Sunday = 6 */
function weekdayMon0(y: number, m: number, d: number): number {
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

type Cell =
  | { kind: "blank" }
  | { kind: "day"; key: DayKey; d: number; weekday: number };

function monthCells(y: number, m: number): Cell[] {
  const offset = weekdayMon0(y, m, 1);
  const n = daysIn(y, m);
  const cells: Cell[] = [];
  for (let i = 0; i < offset; i++) cells.push({ kind: "blank" });
  for (let d = 1; d <= n; d++) cells.push({ kind: "day", key: keyOf(y, m, d), d, weekday: (offset + d - 1) % 7 });
  while (cells.length < 42) cells.push({ kind: "blank" }); // always 6 week columns so months align
  return cells;
}

/* ---- component ---- */

export function YearGrid({ year, today, levels, start, onSelect, describe, phrases }: YearGridProps) {
  const todayMonthRef = useRef<HTMLElement>(null);
  const [noteKey, setNoteKey] = useState<DayKey | null>(null);
  const todayMonth = today.startsWith(`${year}-`) ? Number(today.slice(5, 7)) : -1;

  useEffect(() => {
    todayMonthRef.current?.scrollIntoView({ block: "center" });
  }, []);

  // Tapping anywhere outside a day closes its note.
  useEffect(() => {
    if (!noteKey) return;
    const close = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest("[data-day-cell]")) setNoteKey(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNoteKey(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [noteKey]);

  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-6">
      {MONTHS.map((name, i) => {
        const m = i + 1;
        const cells = monthCells(year, m);
        return (
          <section
            key={name}
            ref={m === todayMonth ? todayMonthRef : undefined}
            aria-label={`${name} ${year}`}
          >
            <h3 className={`mb-2 px-0.5 text-[14px] ${m === todayMonth ? "text-text" : "text-muted"}`}>{name}</h3>
            <div className="grid grid-flow-col grid-cols-6 grid-rows-7 gap-[3px]">
              {cells.map((c, idx) => {
                if (c.kind === "blank") return <div key={`b${idx}`} aria-hidden className="aspect-square" />;
                const level: Level = levels[c.key] ?? 0;
                const isToday = c.key === today;
                const future = c.key > today; // YYYY-MM-DD compares lexically
                const beforeStart = start !== undefined && c.key < start;
                const fill = levelVar(level);
                if (future || beforeStart) {
                  return (
                    <div
                      key={c.key}
                      aria-hidden
                      className="aspect-square rounded-[5px] opacity-45"
                      style={{ backgroundColor: "var(--empty)" }}
                    />
                  );
                }
                const phrase = phrases?.[level] ?? LEVEL_DISPLAY[level].phrase;
                const label = `${WEEKDAYS[c.weekday]} ${c.d} ${name}${isToday ? " (today)" : ""}, ${phrase}`;
                const open = noteKey === c.key;
                const col = Math.floor(idx / 7);
                // Keep the note on screen: hug the outer edge for the outermost columns.
                const align =
                  i % 2 === 0 && col <= 1 ? "left-0" : i % 2 === 1 && col >= 3 ? "right-0" : "left-1/2 -translate-x-1/2";
                const info = open ? describe(c.key) : null;
                return (
                  <div key={c.key} data-day-cell className={`relative ${open ? "z-20" : ""}`}>
                    <button
                      type="button"
                      aria-label={label}
                      aria-expanded={open}
                      onClick={() => setNoteKey(open ? null : c.key)}
                      className={`block aspect-square w-full rounded-[5px] transition-[background-color,transform] duration-200 active:scale-90 ${
                        isToday || open ? "outline-2 outline-offset-1 outline-accent" : ""
                      }`}
                      style={{ backgroundColor: fill, outlineStyle: isToday || open ? "solid" : undefined }}
                    />
                    {info && (
                      <button
                        type="button"
                        onClick={() => {
                          setNoteKey(null);
                          onSelect(c.key);
                        }}
                        className={`day-note fade-up absolute bottom-[calc(100%+8px)] ${align} flex flex-col items-start gap-0.5 whitespace-nowrap rounded-2xl px-3.5 py-2.5 text-left`}
                      >
                        <span className="text-[15px] font-semibold">
                          {info.emoji} {info.phrase} · {info.percent}%
                        </span>
                        <span className="text-[12px] opacity-75">
                          {WEEKDAYS[c.weekday]?.slice(0, 3)} {c.d} {name.slice(0, 3)} · details ›
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

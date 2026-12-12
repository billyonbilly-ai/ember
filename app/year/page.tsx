"use client";

import { useState } from "react";
import type { AppState, DayKey, Level } from "@/lib/types";
import { actions, useAppState, useToday } from "@/lib/store";
import { diffDays, formatLong, parseKey, yearKeys } from "@/lib/dates";
import { canEditDay, isFuture, itemsForDay } from "@/lib/days";
import { dayLevel, levelInfo, percentDone } from "@/lib/scoring";
import { currentStreak, lockedInCount, longestStreak } from "@/lib/streaks";
import { YearGrid } from "@/components/YearGrid";
import { Legend } from "@/components/Legend";
import { StatRow } from "@/components/StatRow";
import { Sheet } from "@/components/Sheet";
import { DayChecklist } from "../_components/DayChecklist";
import { PageSkeleton } from "../_components/PageSkeleton";

const YEAR = 2027;

export default function YearPage() {
  const state = useAppState();
  const today = useToday();
  if (!state || !today) return <PageSkeleton />;
  return <YearView state={state} today={today} />;
}

function YearView({ state, today }: { state: AppState; today: DayKey }) {
  const [selected, setSelected] = useState<DayKey | null>(null);

  const levels: Record<DayKey, Level> = {};
  for (const key of yearKeys(YEAR)) {
    const record = state.days[key];
    if (record) levels[key] = dayLevel(record);
  }

  const daysUntil = diffDays(`${YEAR}-01-01`, today);

  return (
    <div className="flex flex-col gap-7 pb-4">
      <header className="flex flex-col gap-1 pt-2">
        <p className="text-sm text-muted">
          {daysUntil > 0 ? `${daysUntil} days until it begins 🌱` : "One square a day"}
        </p>
        <h1 className="font-serif text-[1.9rem] leading-tight text-text">{YEAR}</h1>
      </header>

      <StatRow
        items={[
          { label: "Current streak", value: `${currentStreak(state.days, today)}` },
          { label: "Longest", value: `${longestStreak(state.days)}` },
          { label: "Locked in", value: `${lockedInCount(state.days, YEAR)}` },
        ]}
      />

      <YearGrid
        year={YEAR}
        today={today}
        levels={levels}
        onSelect={(key) => {
          if (!isFuture(key, today)) setSelected(key);
        }}
        describe={(key) => {
          const record = state.days[key];
          const info = levelInfo(dayLevel(record));
          const items = itemsForDay(record, state.routine);
          return {
            emoji: info.emoji,
            phrase: info.phrase,
            percent: percentDone(items, record?.done ?? []),
          };
        }}
      />

      <Legend variant="phrases" />

      <DaySheet state={state} today={today} day={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function DaySheet({
  state,
  today,
  day,
  onClose,
}: {
  state: AppState;
  today: DayKey;
  day: DayKey | null;
  onClose: () => void;
}) {
  const record = day ? state.days[day] : undefined;
  const level = dayLevel(record);
  const info = levelInfo(level);
  const editable = day ? canEditDay(day, today) : false;
  const items = itemsForDay(record, state.routine);
  const doneItems = record ? items.filter((i) => record.done.includes(i.id)) : [];
  const pct = percentDone(items, record?.done ?? []);
  const isYear = day ? parseKey(day).y === YEAR : false;

  return (
    <Sheet open={day !== null && isYear} onClose={onClose} title={day ? formatLong(day) : ""}>
      {day && (
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <span className="text-3xl" aria-hidden>
              {info.emoji}
            </span>
            <div>
              <p className="font-serif text-xl text-text">{info.phrase}</p>
              <p className="text-sm text-muted">{record ? `${pct}% of the day` : "Nothing logged"}</p>
            </div>
          </div>

          {editable ? (
            <DayChecklist
              day={day}
              record={record}
              routine={state.routine}
              editable
              onToggle={(id) => void actions.toggle(day, id)}
            />
          ) : doneItems.length > 0 ? (
            <div>
              <p className="mb-2 px-1 text-sm text-muted">What got done</p>
              <ul className="flex flex-col">
                {doneItems.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-1 py-2.5">
                    <span aria-hidden className="w-6 text-center">
                      {item.emoji}
                    </span>
                    <span className="flex-1 text-text">{item.label}</span>
                    <span aria-label="done" className="text-sm text-accent">
                      ✓
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-muted">A quiet day. That&apos;s allowed. 🍃</p>
          )}
        </div>
      )}
    </Sheet>
  );
}

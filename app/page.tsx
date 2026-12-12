"use client";

import { useState } from "react";
import type { AppState, DayKey, Level } from "@/lib/types";
import { actions, useAppState, useToday } from "@/lib/store";
import { addDays, formatLong, greeting } from "@/lib/dates";
import { useHour } from "@/lib/clock";
import { canEditDay, itemsForDay, toggleItem } from "@/lib/days";
import { dayLevel, earnedPoints, levelInfo, maxPoints, scoreRatio } from "@/lib/scoring";
import { currentStreak, lockedInCount } from "@/lib/streaks";
import { nextUnseenMilestone } from "@/lib/milestones";
import { LevelIndicator } from "@/components/LevelIndicator";
import { StreakBadge } from "@/components/StreakBadge";
import { MilestoneCard } from "@/components/MilestoneCard";
import { Sheet } from "@/components/Sheet";
import { DayChecklist } from "./_components/DayChecklist";
import { PageSkeleton } from "./_components/PageSkeleton";

export default function TodayPage() {
  const state = useAppState();
  const today = useToday();
  if (!state || !today) return <PageSkeleton />;
  return <TodayView state={state} today={today} />;
}

function TodayView({ state, today }: { state: AppState; today: DayKey }) {
  const hour = useHour();
  const [glow, setGlow] = useState(false);
  const [yesterdayOpen, setYesterdayOpen] = useState(false);

  const yesterday = addDays(today, -1);
  const record = state.days[today];
  const items = itemsForDay(record, state.routine);
  const done = record?.done ?? [];
  const ratio = scoreRatio(items, done);
  const level = dayLevel(record);
  // Today is still being written: an untouched morning reads as a fresh page, not a verdict.
  // (Past days keep the spec's level-0 phrase in the Year view.)
  const shown = level === 0 ? { phrase: "A new day", emoji: "🌅" } : levelInfo(level);
  const streak = currentStreak(state.days, today);
  const locked = lockedInCount(state.days);
  const milestone = nextUnseenMilestone(streak, locked, state.meta.milestonesSeen);

  function toggle(day: DayKey, itemId: string) {
    if (!canEditDay(day, today)) return;
    if (day === today) {
      // Predict the new level so the "Locked in" moment fires exactly when it is reached.
      const next = toggleItem(record, day, state.routine, itemId, 0);
      const before: Level = level;
      const after = dayLevel(next);
      if (after === 4 && before < 4) {
        setGlow(true);
        window.setTimeout(() => setGlow(false), 1600);
      }
    }
    void actions.toggle(day, itemId);
  }

  function dismissMilestone() {
    // The store also marks every smaller milestone already reached, so none trickle out later.
    if (milestone) void actions.markMilestoneSeen(milestone.id);
  }

  const yRecord = state.days[yesterday];
  const yItems = itemsForDay(yRecord, state.routine);
  const yLevel = dayLevel(yRecord);

  return (
    <div className="flex flex-col gap-8 pb-4">
      <header className="flex flex-col gap-1 pt-2">
        <p className="text-sm text-muted">{formatLong(today)}</p>
        <h1 className="font-serif text-[1.9rem] leading-tight text-text">
          {hour === null ? " " : greeting(hour)}
        </h1>
        <div className="mt-4 flex items-center justify-between gap-3">
          <LevelIndicator
            level={level}
            ratio={ratio}
            glow={glow}
            phrase={shown.phrase}
            emoji={shown.emoji}
          />
          <StreakBadge days={streak} />
        </div>
        <p className="sr-only" aria-live="polite">
          {shown.phrase}, {earnedPoints(items, done)} of {maxPoints(items)} points
        </p>
      </header>

      {milestone && (
        <MilestoneCard emoji={milestone.emoji} text={milestone.text} onDismiss={dismissMilestone} />
      )}

      <DayChecklist
        day={today}
        record={record}
        routine={state.routine}
        editable
        onToggle={(id) => toggle(today, id)}
      />

      <button
        type="button"
        onClick={() => setYesterdayOpen(true)}
        className="quiet-link mx-auto mt-2 min-h-12 px-4 text-sm text-muted"
      >
        Forgot something yesterday? Log it ›
      </button>

      <Sheet
        open={yesterdayOpen}
        onClose={() => setYesterdayOpen(false)}
        title={`Yesterday · ${levelInfo(yLevel).emoji} ${levelInfo(yLevel).phrase}`}
      >
        <p className="mb-5 text-sm text-muted">
          {formatLong(yesterday)} · {Math.round(scoreRatio(yItems, yRecord?.done ?? []) * 100)}%
        </p>
        <DayChecklist
          day={yesterday}
          record={yRecord}
          routine={state.routine}
          editable
          onToggle={(id) => toggle(yesterday, id)}
        />
      </Sheet>
    </div>
  );
}

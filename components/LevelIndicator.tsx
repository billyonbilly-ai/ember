"use client";

import type { Level } from "@/lib/types";
import { LEVEL_DISPLAY, levelVar } from "@/lib/levels-theme";

export interface LevelIndicatorProps {
  level: Level;
  /** 0..1 share of today's points. */
  ratio: number;
  /** When this becomes true, a single soft glow pulse plays (the "Locked in" moment). */
  glow?: boolean;
  /** Optional canonical copy from lib/scoring; falls back to the display map. */
  phrase?: string;
  emoji?: string;
}

const R = 9;
const C = 2 * Math.PI * R;

export function LevelIndicator({ level, ratio, glow = false, phrase, emoji }: LevelIndicatorProps) {
  const info = LEVEL_DISPLAY[level];
  const clamped = Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0));
  const pct = clamped >= 1 ? 100 : Math.floor(clamped * 100);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2.5 rounded-full bg-surface py-2 pl-2.5 pr-4 transition-colors duration-200 ${
        glow ? "glow-once" : ""
      }`}
    >
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden className="-rotate-90 shrink-0">
        <circle cx="12" cy="12" r={R} fill="none" stroke="var(--empty)" strokeWidth="3.5" />
        <circle
          cx="12"
          cy="12"
          r={R}
          fill="none"
          stroke={levelVar(level === 0 ? 1 : level)}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - clamped)}
          style={{ transition: "stroke-dashoffset 200ms ease, stroke 200ms ease" }}
          opacity={clamped === 0 ? 0 : 1}
        />
      </svg>
      <span aria-hidden className="text-lg leading-none">
        {emoji ?? info.emoji}
      </span>
      <span className="text-[15px] font-semibold text-text">{phrase ?? info.phrase}</span>
      <span className="sr-only">, {pct}% of today done</span>
    </div>
  );
}

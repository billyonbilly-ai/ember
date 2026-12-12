"use client";

import { CloseIcon } from "@/components/Icons";

export interface MilestoneCardProps {
  emoji: string;
  text: string;
  onDismiss: () => void;
}

export function MilestoneCard({ emoji, text, onDismiss }: MilestoneCardProps) {
  return (
    <div
      role="status"
      className="fade-up flex items-center gap-3 rounded-[20px] bg-surface py-3 pl-4 pr-2 shadow-soft"
    >
      <span aria-hidden className="text-2xl leading-none">
        {emoji}
      </span>
      <p className="flex-1 font-serif text-[17px] leading-snug text-text">{text}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors active:bg-surface-2"
      >
        <CloseIcon size={20} />
      </button>
    </div>
  );
}

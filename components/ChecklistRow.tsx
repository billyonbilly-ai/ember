"use client";

import { CheckIcon } from "@/components/Icons";

export interface ChecklistRowProps {
  emoji: string;
  label: string;
  note?: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

export function ChecklistRow({ emoji, label, note, checked, disabled = false, onToggle }: ChecklistRowProps) {
  function handleClick() {
    if (disabled) return;
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(8);
    }
    onToggle();
  }

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      onClick={handleClick}
      className={`flex min-h-14 w-full items-center gap-3.5 rounded-[18px] px-4 py-3 text-left transition-colors duration-200 ${
        checked
          ? "row-pop-on bg-[color-mix(in_srgb,var(--surface)_35%,transparent)]"
          : "row-pop-off bg-surface"
      } ${disabled ? "" : "active:opacity-80"}`}
    >
      <span
        aria-hidden
        className={`w-7 shrink-0 text-center text-xl leading-none transition-opacity duration-200 ${checked ? "opacity-40 grayscale-[35%]" : ""}`}
      >
        {emoji}
      </span>
      <span className={`flex min-w-0 flex-1 flex-col transition-opacity duration-200 ${checked ? "opacity-55" : ""}`}>
        <span
          className={`text-[16px] leading-snug transition-colors duration-200 ${
            checked ? "text-muted line-through decoration-[color-mix(in_srgb,var(--text-muted)_55%,transparent)] decoration-1" : "text-text"
          }`}
        >
          {label}
        </span>
        {note ? <span className="text-[13px] leading-snug text-muted">{note}</span> : null}
      </span>
      <span
        aria-hidden
        className={`grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-200 ${
          checked
            ? "bg-lvl-3 text-on-lvl"
            : `ring-2 ring-inset ring-[color-mix(in_srgb,var(--text-muted)_40%,transparent)] ${disabled ? "opacity-60" : ""}`
        }`}
      >
        {checked ? <CheckIcon size={16} className="check-in" /> : null}
      </span>
    </button>
  );
}

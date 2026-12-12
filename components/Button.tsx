"use client";

import type { ButtonHTMLAttributes } from "react";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** soft: sand-filled; quiet: text only; accent: warm orange fill for the one main action. */
  variant?: "soft" | "quiet" | "accent";
  size?: "md" | "sm";
  block?: boolean;
}

const VARIANTS = {
  soft: "bg-surface text-text active:bg-empty",
  quiet: "bg-transparent text-accent active:bg-surface",
  accent: "bg-lvl-4 text-on-lvl active:opacity-90",
} as const;

export function Button({ variant = "soft", size = "md", block = false, className = "", type = "button", ...rest }: ButtonProps) {
  const sizeClass = size === "sm" ? "min-h-10 px-4 text-[14px]" : "min-h-12 px-5 text-[16px]";
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-[16px] font-semibold transition-[background-color,opacity,transform] duration-150 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 ${sizeClass} ${VARIANTS[variant]} ${block ? "w-full" : ""} ${className}`}
      {...rest}
    />
  );
}

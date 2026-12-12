import type { HTMLAttributes } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** "surface" (default) or "raised" (lighter fill, soft shadow). */
  tone?: "surface" | "raised";
}

export function Card({ tone = "surface", className = "", ...rest }: CardProps) {
  const toneClass = tone === "raised" ? "bg-surface-2 shadow-soft" : "bg-surface";
  return <div className={`rounded-[20px] p-5 ${toneClass} ${className}`} {...rest} />;
}

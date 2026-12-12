import type { Level } from "@/lib/types";
import { LEVEL_DISPLAY, LEVELS_ASC, levelVar } from "@/lib/levels-theme";

export interface LegendProps {
  /** "compact" = Less ▢▢▢▢▢ More; "phrases" = each swatch with its phrase. */
  variant?: "compact" | "phrases";
  phrases?: Partial<Record<Level, string>>;
}

export function Legend({ variant = "compact", phrases }: LegendProps) {
  if (variant === "phrases") {
    return (
      <ul className="flex flex-col gap-2">
        {[...LEVELS_ASC].reverse().map((l) => (
          <li key={l} className="flex items-center gap-2.5 text-[13px] text-muted">
            <span aria-hidden className="size-3.5 rounded-[4px]" style={{ backgroundColor: levelVar(l) }} />
            <span>
              {LEVEL_DISPLAY[l].emoji} {phrases?.[l] ?? LEVEL_DISPLAY[l].phrase}
            </span>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div role="img" className="flex items-center gap-1.5 text-[12px] text-muted" aria-label="Colour scale from less to more">
      <span className="mr-1">Less</span>
      {LEVELS_ASC.map((l) => (
        <span
          key={l}
          aria-hidden
          title={LEVEL_DISPLAY[l].phrase}
          className="size-3.5 rounded-[4px]"
          style={{ backgroundColor: levelVar(l) }}
        />
      ))}
      <span className="ml-1">More</span>
    </div>
  );
}

"use client";

import type { DayKey, DayRecord, RoutineItem } from "@/lib/types";
import { itemsForDay } from "@/lib/days";
import { ChecklistRow } from "@/components/ChecklistRow";
import { SectionHeading } from "@/components/SectionHeading";

interface Props {
  day: DayKey;
  record: DayRecord | undefined;
  routine: RoutineItem[];
  editable: boolean;
  onToggle: (itemId: string) => void;
}

/** The Morning checklist followed by the Rest of day blocks, for one day. */
export function DayChecklist({ record, routine, editable, onToggle }: Props) {
  const items = itemsForDay(record, routine);
  const done = new Set(record?.done ?? []);
  const morning = items.filter((i) => i.section === "morning");
  const blocks = items.filter((i) => i.section === "day");

  const renderRow = (item: RoutineItem) => (
    <li key={item.id}>
      <ChecklistRow
        emoji={item.emoji}
        label={item.label}
        note={item.note}
        checked={done.has(item.id)}
        disabled={!editable}
        onToggle={() => onToggle(item.id)}
      />
    </li>
  );

  return (
    <div className="flex flex-col gap-8">
      {morning.length > 0 && (
        <section>
          <SectionHeading title="Morning" />
          <ul className="flex flex-col gap-1.5">{morning.map(renderRow)}</ul>
        </section>
      )}
      {blocks.length > 0 && (
        <section>
          <SectionHeading title="Rest of day" hint="Any one keeps your streak" />
          <ul className="flex flex-col gap-1.5">{blocks.map(renderRow)}</ul>
        </section>
      )}
    </div>
  );
}

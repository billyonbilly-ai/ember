export interface StatRowProps {
  items: { label: string; value: string | number }[];
}

export function StatRow({ items }: StatRowProps) {
  return (
    <dl className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))` }}>
      {items.map((it) => (
        <div key={it.label} className="flex flex-col items-center rounded-[18px] bg-surface-2 px-2 py-4 text-center">
          <dd className="font-serif text-[26px] leading-none text-text">{it.value}</dd>
          <dt className="mt-1.5 text-[12px] leading-tight text-muted">{it.label}</dt>
        </div>
      ))}
    </dl>
  );
}

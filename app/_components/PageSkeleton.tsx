/** Shown for the split second before IndexedDB has loaded. Deliberately almost empty. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4 pt-2 opacity-60">
      <div className="h-4 w-36 rounded-full bg-surface" />
      <div className="h-9 w-64 rounded-2xl bg-surface" />
    </div>
  );
}

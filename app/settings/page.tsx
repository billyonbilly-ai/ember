"use client";

import { useRef, useState } from "react";
import type { AppState, RoutineItem, Section, ThemePref } from "@/lib/types";
import { actions, useAppState, useToday } from "@/lib/store";
import { sortItems } from "@/lib/days";
import { buildExport, daysSinceBackup, exportFilename, parseImport, serializeExport, type ImportResult } from "@/lib/backup";
import { BLOCK_MINUTE_OPTIONS, blockWeight, formatDuration, makeBlock, MORNING_WEIGHT, POINTS_PER_HOUR } from "@/lib/seed";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Segmented } from "@/components/Segmented";
import { SectionHeading } from "@/components/SectionHeading";
import { PageSkeleton } from "../_components/PageSkeleton";

export default function SettingsPage() {
  const state = useAppState();
  const today = useToday();
  if (!state || !today) return <PageSkeleton />;
  return <SettingsView state={state} />;
}

function SettingsView({ state }: { state: AppState }) {
  return (
    <div className="flex flex-col gap-10 pb-4">
      <header className="pt-2">
        <h1 className="font-serif text-[1.9rem] leading-tight text-text">Settings</h1>
      </header>

      <RoutineEditor routine={state.routine} />

      <section>
        <SectionHeading title="Theme" />
        <Segmented<ThemePref>
          options={[
            { value: "light", label: "☀️ Light" },
            { value: "dark", label: "🌙 Dark" },
            { value: "system", label: "System" },
          ]}
          value={state.meta.theme}
          onChange={(t) => void actions.setTheme(t)}
        />
      </section>

      <Backup state={state} />

      <p className="text-center text-sm text-muted">
        Ember · version {process.env.NEXT_PUBLIC_APP_VERSION} · made for one 🧡
      </p>
    </div>
  );
}

/* ----------------------------- Routine editor ----------------------------- */

function newId() {
  return `item-${crypto.randomUUID().slice(0, 8)}`;
}

function RoutineEditor({ routine }: { routine: RoutineItem[] }) {
  const sorted = sortItems(routine);
  const [reordering, setReordering] = useState(false);

  function commit(next: RoutineItem[]) {
    // Re-number order within each section so it stays dense.
    const renumbered = (["morning", "day"] as Section[]).flatMap((section) =>
      next.filter((i) => i.section === section).map((i, order) => ({ ...i, order })),
    );
    void actions.setRoutine(renumbered);
  }

  function update(id: string, patch: Partial<RoutineItem>) {
    commit(sorted.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }

  function move(id: string, dir: -1 | 1) {
    const item = sorted.find((i) => i.id === id);
    if (!item) return;
    const list = sorted.filter((i) => i.section === item.section);
    const idx = list.findIndex((i) => i.id === id);
    const swap = list[idx + dir];
    if (!swap) return;
    list[idx] = swap;
    list[idx + dir] = item;
    commit([...sorted.filter((i) => i.section !== item.section), ...list]);
  }

  function remove(id: string) {
    commit(sorted.filter((i) => i.id !== id));
  }

  function add(section: Section) {
    const order = sorted.filter((i) => i.section === section).length;
    const item: RoutineItem =
      section === "morning"
        ? { id: newId(), label: "New habit", emoji: "🌿", section, weight: MORNING_WEIGHT, order }
        : makeBlock({ id: newId(), label: "New block", emoji: "✨", order });
    commit([...sorted, item]);
  }

  return (
    <section className="flex flex-col gap-8">
      <div className="flex items-start justify-between gap-3">
        <SectionHeading title="Your routine" hint="Changes apply from today on. Past days keep their own list." />
        <Button variant="quiet" size="sm" className="min-h-11 shrink-0" onClick={() => setReordering((r) => !r)}>
          {reordering ? "Done" : "Reorder"}
        </Button>
      </div>
      {(["morning", "day"] as Section[]).map((section) => {
        const list = sorted.filter((i) => i.section === section);
        return (
          <div key={section}>
            <h3 className="mb-3 text-sm font-semibold tracking-wide text-muted">
              {section === "morning"
                ? "Morning · 1 point each"
                : `Rest of day · ${POINTS_PER_HOUR} points per hour`}
            </h3>
            <ul className="flex flex-col gap-2">
              {list.map((item, idx) => (
                <RoutineRow
                  key={item.id}
                  item={item}
                  first={idx === 0}
                  last={idx === list.length - 1}
                  reordering={reordering}
                  onUpdate={(patch) => update(item.id, patch)}
                  onMove={(dir) => move(item.id, dir)}
                  onRemove={() => remove(item.id)}
                />
              ))}
            </ul>
            <Button variant="quiet" className="mt-3 w-full" onClick={() => add(section)}>
              + Add {section === "morning" ? "a morning habit" : "a block"}
            </Button>
          </div>
        );
      })}
    </section>
  );
}

function RoutineRow({
  item,
  first,
  last,
  reordering,
  onUpdate,
  onMove,
  onRemove,
}: {
  item: RoutineItem;
  first: boolean;
  last: boolean;
  reordering: boolean;
  onUpdate: (patch: Partial<RoutineItem>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <li className="flex items-center gap-1.5 rounded-2xl bg-surface py-1.5 pr-1.5 pl-2">
      <input
        aria-label={`Emoji for ${item.label}`}
        defaultValue={item.emoji}
        onBlur={(e) => {
          const v = e.currentTarget.value.trim();
          if (v && v !== item.emoji) onUpdate({ emoji: v });
          else e.currentTarget.value = item.emoji;
        }}
        className="field h-11 w-11 shrink-0 rounded-xl text-center text-xl"
      />
      <input
        aria-label="Label"
        defaultValue={item.label}
        onBlur={(e) => {
          const v = e.currentTarget.value.trim();
          if (v && v !== item.label) onUpdate({ label: v });
          else e.currentTarget.value = item.label;
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        className="field h-11 min-w-0 flex-1 rounded-xl px-2 text-text"
      />
      {item.section === "day" && !confirming && !reordering && (
        <label className="relative shrink-0">
          <span className="sr-only">
            Time limit for {item.label} ({blockWeight(item.minutes ?? 120)} points)
          </span>
          <select
            value={item.minutes ?? 120}
            onChange={(e) => {
              const minutes = Number(e.currentTarget.value);
              onUpdate({ minutes, weight: blockWeight(minutes), note: formatDuration(minutes) });
            }}
            className="duration-pill h-11 rounded-xl px-3 text-text"
          >
            {BLOCK_MINUTE_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {formatDuration(m)}
              </option>
            ))}
          </select>
        </label>
      )}
      {confirming ? (
        <>
          <button type="button" className="icon-btn px-3 text-sm text-clay" onClick={onRemove}>
            Remove
          </button>
          <button type="button" className="icon-btn px-2 text-sm text-muted" onClick={() => setConfirming(false)}>
            Keep
          </button>
        </>
      ) : reordering ? (
        <>
          <button
            type="button"
            aria-label={`Move ${item.label} up`}
            className="icon-btn"
            disabled={first}
            onClick={() => onMove(-1)}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label={`Move ${item.label} down`}
            className="icon-btn"
            disabled={last}
            onClick={() => onMove(1)}
          >
            ↓
          </button>
        </>
      ) : (
        <button
          type="button"
          aria-label={`Remove ${item.label}`}
          className="icon-btn"
          onClick={() => setConfirming(true)}
        >
          ×
        </button>
      )}
    </li>
  );
}

/* --------------------------------- Backup --------------------------------- */

function Backup({ state }: { state: AppState }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Extract<ImportResult, { ok: true }> | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  const since = daysSinceBackup(state.meta.lastBackupAt, now);
  const ageDays = Math.floor((now - state.meta.createdAt) / 86_400_000);
  const nudge = since === null ? ageDays > 14 : since > 14;

  async function exportData() {
    const now = new Date();
    // The file records itself as the latest backup, so a restore keeps the right "Last backup" date.
    const file = buildExport({ ...state, meta: { ...state.meta, lastBackupAt: now.getTime() } }, now);
    const text = serializeExport(file);
    const name = exportFilename(file.exportedAt.slice(0, 10));
    const blob = new Blob([text], { type: "application/json" });
    const asFile = new File([blob], name, { type: "application/json" });
    const touch = window.matchMedia("(pointer: coarse)").matches;
    try {
      if (touch && navigator.canShare?.({ files: [asFile] })) {
        // On iPhone the share sheet is the reliable way to "Save to Files".
        await navigator.share({ files: [asFile], title: "Ember backup" });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      await actions.markBackedUp(now.getTime());
      setMessage("Saved. Your days are safe 🌿");
    } catch {
      setMessage("No worries, nothing was saved. Try again any time.");
    }
  }

  async function onPick(file: File | undefined) {
    if (!file) return;
    const result = parseImport(await file.text());
    if (fileRef.current) fileRef.current.value = "";
    if (result.ok) {
      setPending(result);
      setMessage(null);
    } else {
      setPending(null);
      setMessage(result.error);
    }
  }

  async function confirmImport() {
    if (!pending) return;
    await actions.importState(pending.state);
    setPending(null);
    setMessage("All restored. Welcome back 🧡");
  }

  return (
    <section>
      <SectionHeading title="Your data" hint="Everything lives on this device only." />
      <Card className="flex flex-col gap-4">
        <p className={nudge ? "text-text" : "text-sm text-muted"}>
          {since === null
            ? nudge
              ? "No backup yet. It's worth saving one now and then 🌿"
              : "No backup yet."
            : `Last backup: ${since === 0 ? "today" : since === 1 ? "yesterday" : `${since} days ago`}${nudge ? " 🌿" : ""}`}
        </p>
        {nudge && (
          <p className="text-sm text-muted">
            Removing the app from your home screen also removes its data, so a backup keeps your year safe.
          </p>
        )}
        <div className="flex gap-2">
          <Button variant="accent" className="flex-1" onClick={exportData}>
            Export
          </Button>
          <Button variant="quiet" className="flex-1" onClick={() => fileRef.current?.click()}>
            Import
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void onPick(e.currentTarget.files?.[0])}
          />
        </div>

        {pending && (
          <div className="flex flex-col gap-3 rounded-2xl bg-bg p-4">
            <p className="text-text">
              Replace everything on this device with this backup? It holds {pending.summary.days}{" "}
              {pending.summary.days === 1 ? "day" : "days"} and {pending.summary.items} routine items.
            </p>
            <div className="flex gap-2">
              <Button variant="accent" className="flex-1" onClick={confirmImport}>
                Yes, restore
              </Button>
              <Button variant="quiet" className="flex-1" onClick={() => setPending(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {message && (
          <p role="status" className="text-sm text-muted">
            {message}
          </p>
        )}
      </Card>
    </section>
  );
}

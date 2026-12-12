import { describe, expect, it } from "vitest";
import { buildExport, daysSinceBackup, exportFilename, parseImport, serializeExport } from "@/lib/backup";
import { CURRENT_SCHEMA_VERSION, migrateState } from "@/lib/migrations";
import { seedRoutine } from "@/lib/seed";
import type { AppState } from "@/lib/types";
import { daysOf } from "./helpers";

function sampleState(): AppState {
  const routine = seedRoutine();
  routine[0]!.note = "early";
  return {
    routine,
    days: {
      ...daysOf([["2026-12-31", 20], ["2027-01-01", 10], ["2028-02-29", 0]]),
      "2027-01-02": { date: "2027-01-02", items: [], done: [], updatedAt: 5 },
    },
    meta: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      theme: "dark",
      milestonesSeen: ["streak-7"],
      lastBackupAt: 1_700_000_000_000,
      createdAt: 1_600_000_000_000,
    },
  };
}

function exported(mut?: (f: Record<string, unknown>) => void): string {
  const f = JSON.parse(serializeExport(buildExport(sampleState(), new Date(0)))) as Record<string, unknown>;
  mut?.(f);
  return JSON.stringify(f);
}

describe("backup", () => {
  it("export -> import round-trips deep-equal (keeps lastBackupAt)", () => {
    const state = sampleState();
    const file = buildExport(state, new Date("2027-01-02T10:00:00Z"));
    expect(file.app).toBe("ember");
    expect(file.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(file.exportedAt).toBe("2027-01-02T10:00:00.000Z");
    const res = parseImport(serializeExport(file));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state).toEqual(state);
    expect(res.state.meta.lastBackupAt).toBe(1_700_000_000_000);
    expect(res.summary).toEqual({ days: 4, items: 14 });
  });

  it("export is a deep copy", () => {
    const state = sampleState();
    const file = buildExport(state, new Date(0));
    file.routine[0]!.label = "changed";
    expect(state.routine[0]!.label).toBe("Wake");
  });

  it.each([
    ["bad JSON", "{not json", /valid JSON/],
    ["not an object", "[1,2]", /Ember backup/],
    ["other app", JSON.stringify({ app: "other", routine: [] }), /Ember backup/],
    ["newer version", exported((f) => (f.schemaVersion = 99)), /newer version/],
    ["malformed day key", exported((f) => ((f.days as Record<string, unknown>)["2027-13-40"] = {})), /valid date/],
    ["day not an object", exported((f) => ((f.days as Record<string, unknown>)["2027-01-05"] = 3)), /Day 2027-01-05/],
    ["done not a list", exported((f) => (((f.days as Record<string, Record<string, unknown>>)["2027-01-01"]!).done = "x")), /completed/],
    ["bad routine", exported((f) => (f.routine = "nope")), /routine/],
    ["bad theme", exported((f) => ((f.meta as Record<string, unknown>).theme = "blue")), /theme/],
  ])("rejects %s with a friendly message", (_name, text, re) => {
    const res = parseImport(text);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(re);
  });

  it("daysSinceBackup", () => {
    expect(daysSinceBackup(null, 1000)).toBeNull();
    const day = 86_400_000;
    expect(daysSinceBackup(0, day - 1)).toBe(0);
    expect(daysSinceBackup(0, day * 3 + 5)).toBe(3);
    expect(daysSinceBackup(10 * day, 0)).toBe(0);
  });
});

describe("migrations", () => {
  it("upgrades a v0-shaped object", () => {
    const v0 = {
      routine: [
        { id: "wake", label: "Wake", emoji: "☀️", section: "morning" },
        { id: "read", label: "Read", emoji: "📖", section: "morning" },
        { id: "writing", label: "Writing", emoji: "✍🏾", section: "day", note: null },
      ],
      days: {
        "2027-01-01": { done: ["wake", "writing", "ghost"] },
        "2027-01-02": { date: "2027-01-02", items: [{ id: "x", label: "X", section: "day" }], done: ["x"], updatedAt: 9 },
      },
      meta: { theme: "light" },
    };
    const s = migrateState(v0, 0, 42);
    expect(s.routine.map((i) => [i.id, i.weight, i.order])).toEqual([
      ["wake", 1, 0], ["read", 1, 1], ["writing", 4, 0],
    ]);
    // v0 → v1 gives the block 3 points; v1 → v2 turns that into a 2-hour, 4-point block.
    expect(s.routine[2]).toMatchObject({ minutes: 120, note: "2 hrs" });
    expect(s.days["2027-01-01"]).toMatchObject({ date: "2027-01-01", done: ["wake", "writing"], updatedAt: 0 });
    expect(s.days["2027-01-01"]!.items).toHaveLength(3);
    expect(s.days["2027-01-02"]!.items[0]).toMatchObject({ weight: 3, order: 0 });
    expect(s.meta).toEqual({
      schemaVersion: 2, theme: "light", milestonesSeen: [], lastBackupAt: null, createdAt: 42,
    });
  });

  it("imports a file without schemaVersion as v0", () => {
    const res = parseImport(JSON.stringify({ app: "2027", routine: seedRoutine(), days: {} }));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.state.meta.theme).toBe("system");
  });

  it("does not mutate its input", () => {
    const v0 = { routine: [{ id: "a", label: "A", emoji: "a", section: "morning" }], days: {} };
    const copy = structuredClone(v0);
    migrateState(v0, 0, 1);
    expect(v0).toEqual(copy);
  });
});

describe("rename from 2027 to Ember", () => {
  it("still imports backups made under the old name", () => {
    const old = {
      app: "2027",
      schemaVersion: 1,
      exportedAt: "2026-12-20T10:00:00.000Z",
      routine: seedRoutine(),
      days: {},
      meta: { schemaVersion: 1, theme: "dark", milestonesSeen: [], lastBackupAt: null, createdAt: 1 },
    };
    const res = parseImport(JSON.stringify(old));
    expect(res.ok).toBe(true);
  });

  it("names new backups after Ember", () => {
    expect(exportFilename("2027-03-14")).toBe("ember-backup-2027-03-14.json");
  });
});

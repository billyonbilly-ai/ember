import { describe, expect, it } from "vitest";

describe("SSR safety", () => {
  it("store and db modules import without touching indexedDB/window", async () => {
    expect(typeof (globalThis as { indexedDB?: unknown }).indexedDB).toBe("undefined");
    const store = await import("@/lib/store");
    const db = await import("@/lib/db");
    expect(typeof store.actions.toggle).toBe("function");
    expect(typeof db.loadState).toBe("function");
    expect(store.resolveTheme("dark")).toBe("dark");
    expect(store.resolveTheme("system")).toBe("light");
    await expect(db.loadState()).rejects.toThrow(/IndexedDB/);
  });
});

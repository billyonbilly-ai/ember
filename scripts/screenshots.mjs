// Captures review screenshots of every key state of the app, in light and dark.
//
//   npm run build && npm start          # in one terminal (or PORT=3123 npm start -- -p 3123)
//   npm run screenshots                 # in another; writes screenshots/<theme>-<state>.png
//
// Assumes a server is already running on $PORT (default 3000). "Today" is pinned
// to 2027-06-12 09:00 in Africa/Lagos via Playwright's clock, and state is seeded
// by writing straight into IndexedDB in the same format lib/db.ts uses.
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "@playwright/test";

export const BASE = `http://localhost:${process.env.PORT ?? 3000}`;
export const NOW = new Date("2027-06-12T09:00:00+01:00");
export const TODAY = "2027-06-12";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "screenshots");

export const IPHONE = {
  viewport: { width: 393, height: 852 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  timezoneId: "Africa/Lagos",
  locale: "en-GB",
};

/* ------------------------------------------------------------------ data */

const MORNING = [
  ["wake", "Wake", "☀️"], ["visualize", "Visualize the life you want", "🌌"], ["brush", "Brush + convenience", "🪥"],
  ["walk", "Walk", "🚶🏾"], ["read", "Read", "📖"], ["coffee", "Coffee + breakfast", "☕"], ["train", "Train", "🏋🏾"],
  ["shake", "Protein shake", "🥤"], ["shower", "Shower", "🚿"], ["eat", "Eat", "🍳"], ["learn", "Learn something", "🧠"],
];
const BLOCKS = [["writing", "Writing", "✍🏾"], ["tech", "Tech", "💻"], ["music", "Music production", "🎹"]];

/** Mirrors lib/seed.ts seedRoutine(). */
export function seedRoutine() {
  return [
    ...MORNING.map(([id, label, emoji], order) => ({ id, label, emoji, section: "morning", weight: 1, order })),
    ...BLOCKS.map(([id, label, emoji], order) => ({ id, label, emoji, section: "day", minutes: 120, weight: 4, order, note: "2 hrs" })),
  ];
}
export const MORNING_IDS = MORNING.map((m) => m[0]);
export const BLOCK_IDS = BLOCKS.map((b) => b[0]);

export function addDays(key, n) {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10); // pure calendar math on a UTC date, fine here
}

export function meta(over = {}) {
  return {
    schemaVersion: 2,
    theme: "system",
    milestonesSeen: [],
    lastBackupAt: null,
    createdAt: new Date("2026-12-20T10:00:00+01:00").getTime(),
    ...over,
  };
}

export function day(date, done, items = seedRoutine()) {
  return { date, items, done, updatedAt: new Date(`${date}T21:00:00+01:00`).getTime() };
}

/** done-ids for a target level out of 23 points (11 morning x1, 3 two-hour blocks x4). */
export function doneFor(level, rnd = Math.random) {
  const shuffled = (a) => [...a].sort(() => rnd() - 0.5);
  if (level === 4) return [...MORNING_IDS, ...BLOCK_IDS];
  if (level === 3) return [...MORNING_IDS.slice(0, 10 + Math.floor(rnd() * 2)), ...BLOCK_IDS.slice(0, 2)]; // 18-19
  if (level === 2) return [...shuffled(MORNING_IDS).slice(0, 8 + Math.floor(rnd() * 2)), ...shuffled(BLOCK_IDS).slice(0, 1)]; // 12-13
  if (level === 1) return shuffled(MORNING_IDS).slice(0, 2 + Math.floor(rnd() * 5)); // 2-6
  return [];
}

function prng(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

/** Realistic history Jan 1 to Jun 11: mostly showing up, a few gaps and dips. */
export function history() {
  const rnd = prng(2027);
  const days = {};
  for (let k = "2027-01-01"; k < TODAY; k = addDays(k, 1)) {
    const r = rnd();
    if (r < 0.1) continue; // untouched gap
    const level = r < 0.16 ? 0 : r < 0.3 ? 1 : r < 0.55 ? 2 : r < 0.82 ? 3 : 4;
    days[k] = day(k, doneFor(level, rnd));
  }
  // A clean streak through the last two weeks.
  for (let i = 1; i <= 12; i++) {
    const k = addDays(TODAY, -i);
    days[k] = day(k, doneFor(i % 4 === 0 ? 4 : 3, rnd));
  }
  return days;
}

/** Writes state into IDB '2027-db' / store 'kv' exactly like lib/db.ts replaceState. */
export async function seed(page, state) {
  await page.evaluate(async (st) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open("2027-db");
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction("kv", "readwrite");
      const s = tx.objectStore("kv");
      s.clear();
      s.put(st.routine, "routine");
      s.put(st.meta, "meta");
      for (const d of Object.values(st.days)) s.put(d, `day:${d.date}`);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
    localStorage.setItem("2027-theme", st.meta.theme);
  }, state);
}

export async function dumpIdb(page) {
  return page.evaluate(async () => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open("2027-db");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const out = await new Promise((res, rej) => {
      const tx = db.transaction("kv", "readonly");
      const s = tx.objectStore("kv");
      const keysReq = s.getAllKeys();
      const valsReq = s.getAll();
      tx.oncomplete = () => res(Object.fromEntries(keysReq.result.map((k, i) => [k, valsReq.result[i]])));
      tx.onerror = () => rej(tx.error);
    });
    db.close();
    return out;
  });
}

/** New context + page with the pinned clock. */
export async function newPage(browser, opts = {}) {
  const context = await browser.newContext({ ...IPHONE, ...opts });
  const page = await context.newPage();
  await page.clock.install({ time: NOW });
  return { context, page };
}

/** Navigate, seed, reload, wait for the app to render real content. */
export async function openWith(page, state, url = "/") {
  await page.goto(BASE + "/");
  await page.waitForSelector("header h1, h1");
  await seed(page, state);
  await page.goto(BASE + url);
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(450); // let entrance animations settle
}

/* ----------------------------------------------------------- safe areas */

// Chromium can't emulate env(safe-area-inset-*), so replace the rules from
// app/globals.css with fixed iPhone 15 values (59px top, 34px bottom).
export const SAFE_AREA_CSS = `
.app-main { padding-top: calc(59px + 20px) !important; padding-bottom: calc(var(--tabbar-h) + 34px + 32px) !important; }
.tabbar { padding-bottom: 34px !important; }
.safe-bottom { padding-bottom: calc(34px + 20px) !important; }
.sheet-panel { padding-bottom: calc(34px + 20px) !important; }
`;

export async function addSafeAreaOverlay(page) {
  await page.addStyleTag({ content: SAFE_AREA_CSS });
  await page.evaluate(() => {
    const bar = (css) => {
      const el = document.createElement("div");
      el.setAttribute("data-qa-overlay", "");
      el.style.cssText = `position:fixed;left:0;right:0;z-index:9999;pointer-events:none;${css}`;
      document.body.appendChild(el);
    };
    bar("top:0;height:59px;background:rgba(255,0,128,.18);");
    bar("top:11px;left:50%;right:auto;width:126px;height:37px;margin-left:-63px;border-radius:20px;background:#000;");
    bar("bottom:0;height:34px;background:rgba(0,128,255,.18);");
    bar("bottom:8px;left:50%;right:auto;width:134px;height:5px;margin-left:-67px;border-radius:3px;background:#000;");
  });
  await page.waitForTimeout(100);
}

/* ------------------------------------------------------------------ main */

async function shot(page, name, fullPage = false) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage });
  console.log("  saved", path.relative(ROOT, file));
}

async function exportJson(state) {
  const file = path.join(OUT, "_seeded-backup.json");
  const data = { app: "2027", schemaVersion: 1, exportedAt: NOW.toISOString(), ...state };
  await writeFile(file, JSON.stringify(data, null, 2));
  return file;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chromium" });
  const rich = { routine: seedRoutine(), days: history(), meta: meta({ milestonesSeen: ["streak-7", "locked-7", "locked-30"], lastBackupAt: NOW.getTime() - 2 * 86_400_000 }) };
  delete rich.days[TODAY];
  const backupFile = await exportJson(rich);

  for (const theme of ["light", "dark"]) {
    console.log(`\n${theme}`);
    const { context, page } = await newPage(browser, { colorScheme: theme });

    // (a) empty
    await openWith(page, { routine: seedRoutine(), days: {}, meta: meta({ createdAt: NOW.getTime() }) });
    await shot(page, `${theme}-today-empty`);

    // (b) partial: Warming up (8/23) and In the zone (20/23)
    const m8 = MORNING_IDS.slice(0, 8);
    await openWith(page, { ...rich, days: { ...rich.days, [TODAY]: day(TODAY, m8) } });
    await shot(page, `${theme}-today-partial-warming`);
    await openWith(page, { ...rich, days: { ...rich.days, [TODAY]: day(TODAY, [...MORNING_IDS.slice(0, 8), "writing", "tech", "music"]) } });
    await shot(page, `${theme}-today-partial-zone`);
    await shot(page, `${theme}-today-partial-zone-full`, true);

    // (c) locked: click the last item and capture the glow mid-pulse, then settled
    const almost = [...MORNING_IDS, "writing", "tech"];
    await openWith(page, { ...rich, days: { ...rich.days, [TODAY]: day(TODAY, almost) } });
    await page.getByRole("checkbox", { name: /Music production/ }).click();
    await page.waitForTimeout(380);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, `${theme}-today-locked-glow`);
    await page.waitForTimeout(1600);
    await shot(page, `${theme}-today-locked`);

    // (d) milestone: 30 qualifying days ending yesterday, none seen
    const streakDays = {};
    for (let i = 1; i <= 30; i++) {
      const k = addDays(TODAY, -i);
      streakDays[k] = day(k, doneFor(3, () => 0.4));
    }
    await openWith(page, { routine: seedRoutine(), days: streakDays, meta: meta() });
    await shot(page, `${theme}-today-milestone`);

    // (e) year grid
    await openWith(page, rich, "/year");
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, `${theme}-year`);
    await shot(page, `${theme}-year-full`, true);

    // (f) day sheets: a read-only past day and yesterday (editable)
    await page.getByRole("button", { name: /^Thursday 3 June/ }).click();
    await page.waitForTimeout(400);
    await shot(page, `${theme}-year-note`);
    await page.getByRole("button", { name: /details/ }).click();
    await page.waitForTimeout(400);
    await shot(page, `${theme}-year-sheet-past`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /^Friday 11 June/ }).click();
    await page.getByRole("button", { name: /details/ }).click();
    await page.waitForTimeout(400);
    await shot(page, `${theme}-year-sheet-yesterday`);
    await page.keyboard.press("Escape");

    // (g) settings
    await openWith(page, rich, "/settings");
    await shot(page, `${theme}-settings`);
    await shot(page, `${theme}-settings-full`, true);

    // (h) import confirmation
    await page.locator('input[type="file"]').setInputFiles(backupFile);
    await page.getByText(/Replace everything on this device/).waitFor();
    await page.getByText(/Replace everything on this device/).scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await shot(page, `${theme}-settings-import-confirm`);

    // (i) backup reminder (last backup 23 days ago)
    await openWith(page, { ...rich, meta: { ...rich.meta, lastBackupAt: NOW.getTime() - 23 * 86_400_000 } }, "/settings");
    await page.getByText(/Last backup/).scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await shot(page, `${theme}-settings-backup-reminder`);

    // Safe-area simulation (iPhone 15: 59px top, 34px bottom)
    await openWith(page, { ...rich, days: { ...rich.days, [TODAY]: day(TODAY, m8) } });
    await addSafeAreaOverlay(page);
    await shot(page, `${theme}-safearea-today`);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(150);
    await shot(page, `${theme}-safearea-today-bottom`);
    await openWith(page, rich, "/year");
    await addSafeAreaOverlay(page);
    await page.getByRole("button", { name: /^Friday 11 June/ }).click();
    await page.waitForTimeout(400);
    await shot(page, `${theme}-safearea-year-sheet`);

    await context.close();
  }

  // Desktop
  console.log("\ndesktop");
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: "light", timezoneId: "Africa/Lagos", locale: "en-GB" });
  const page = await context.newPage();
  await page.clock.install({ time: NOW });
  await openWith(page, { ...rich, days: { ...rich.days, [TODAY]: day(TODAY, MORNING_IDS.slice(0, 8)) } });
  await shot(page, "light-desktop-today");
  await openWith(page, rich, "/year");
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "light-desktop-year");
  await context.close();

  await browser.close();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

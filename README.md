# Ember

A calm little notebook for my daily routine, one square a day, year after year (it started in December 2026).
It's an installable PWA: no accounts and no backend, and everything stays on the device.

- **Today** (`/`): the morning checklist and the rest-of-day blocks, with today's level and the streak.
- **Year** (`/year`): a year as a month-by-month grid, with ‹ › to browse earlier years. Tap a day for a quick note (level and %), then tap the note for the full day.
- **Settings** (`/settings`): edit the routine, switch the theme, back up and restore.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run build` / `npm start` | Production build and server. The service worker only registers in production. |
| `npm test` | Vitest suite for scoring, levels, streaks, dates, snapshots, milestones and backup. |
| `npm run typecheck` | `tsc --noEmit` (strict). |
| `npm run lint` | ESLint (Next + React Compiler rules). |
| `npm run icons` | Re-render the PNG icons from `public/icons/*.svg` (uses Playwright's Chromium). |
| `npm run screenshots` | iPhone-sized screenshots of every page and state, in both themes, saved to `screenshots/`. Needs `npm run build` first. |

To try offline mode locally: run `npm run build && npm start`, open the app once, then turn on
DevTools → Network → Offline and reload.

## Deploy (Vercel)

It needs no configuration. Push the repo to GitHub, then choose **Import Project** on
[vercel.com/new](https://vercel.com/new) and accept the defaults. You can also run `npx vercel` from this folder.
Every push to `main` redeploys. Installed copies pick up the new version the next time they're opened.

## Put it on your iPhone

1. Open the deployed URL in **Safari**. Installing only works from Safari, not from in-app browsers.
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Launch **Ember** from the home screen. It opens full screen like a native app and works offline from then on.

> **Back up now and then.** Your data lives in the app's on-device storage (IndexedDB). Removing the
> app from the home screen, or clearing Safari's website data, deletes it. Go to Settings and tap
> Export to save a JSON file to Files, and Import to restore it. Settings shows a gentle reminder
> after 14 days without a backup.

## How it works

- **Scoring.** One point is roughly 30 minutes of effort. Each morning habit is worth 1 point. Each
  rest-of-day block has a time limit (30 minutes to 4 hours, set in Settings) and earns 2 points per
  hour, so a 2-hour block is worth 4. The default routine is 11 + 3 × 4 = 23 points a day, about half
  morning and half deep work. Finishing the whole morning on its own is 47% (*Warming up*); the
  morning plus one block is 65% (*Showing up*).
- **Levels.** 100% is *Locked in* 💪🏼, 75–99% *In the zone* 🔥, 50–74% *Showing up* 🌤️,
  1–49% *Warming up* 🌱, and 0% *Not good enough* 🫥.
- **Streak.** A day keeps the streak when at least one rest-of-day block is checked; morning
  items count toward the level but not the streak. (A routine with no blocks falls back to any
  checked item.) If today has no block yet, the streak counts from yesterday,
  so it never looks broken in the middle of the day.
- **Snapshots.** The first time a day is touched, it stores its own copy of the routine. Editing the
  routine later updates today's list but never changes past days.
- **Editing.** Today and yesterday can be edited, for late logging. Older days are read-only.
- **Dates.** Day keys are `YYYY-MM-DD` in Africa/Lagos time, never UTC.
- **Years.** The Year page goes from 2026 (when tracking began) to the current year. Days before your
  first launch are shown faded, not as missed. The current streak carries across New Year's.
- **Name.** The app was first called "2027". Its on-device storage keys still use that name so
  existing data keeps working, and backups from that time import normally.

## Code map

```
app/            pages (all client components) + manifest
components/     UI pieces: rows, sheet, year grid, tab bar…
lib/            pure logic (dates, scoring, streaks, milestones, days, backup)
                + storage (db.ts, migrations.ts) and the client store (store.ts)
public/sw.js    hand-written service worker (offline app shell)
public/icons/   icon sources (SVG) and generated PNGs
tests/          Vitest suite
```

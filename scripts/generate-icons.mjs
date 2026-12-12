#!/usr/bin/env node
/**
 * Renders the SVG icon sources in public/icons/ to the PNGs the app ships:
 *
 *   public/icons/icon-192.png           192x192  ("any", rounded tile, transparent corners)
 *   public/icons/icon-512.png           512x512  ("any")
 *   public/icons/icon-maskable-512.png  512x512  (maskable, full-bleed)
 *   public/icons/apple-touch-icon.png   180x180  (full-bleed, opaque; iOS rounds it itself)
 *   app/favicon.ico                     16/32/48 PNG-in-ICO
 *
 * Uses Playwright's Chromium (devDependency). The SVGs are inlined into an
 * HTML page that loads Fraunces from Google Fonts, so network access is needed
 * when you run this. The output files are committed; nothing here runs at
 * build time.
 *
 * Usage: npm run icons   (if Chromium is missing: npx playwright install chromium)
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const iconsDir = join(root, "public", "icons");

const FONT_CSS =
  "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght,SOFT@9..144,100..900,0..100&display=block";

const anySvg = await readFile(join(iconsDir, "icon.svg"), "utf8");
const maskableSvg = await readFile(join(iconsDir, "icon-maskable.svg"), "utf8");
// Apple touch icon: same artwork as the "any" icon but square and opaque.
const appleSvg = anySvg.replaceAll(' rx="112"', "");

/** @type {{ svg: string; size: number; out: string; transparent: boolean }[]} */
const jobs = [
  { svg: anySvg, size: 192, out: join(iconsDir, "icon-192.png"), transparent: true },
  { svg: anySvg, size: 512, out: join(iconsDir, "icon-512.png"), transparent: true },
  { svg: maskableSvg, size: 512, out: join(iconsDir, "icon-maskable-512.png"), transparent: false },
  { svg: appleSvg, size: 180, out: join(iconsDir, "apple-touch-icon.png"), transparent: false },
];
const faviconSizes = [16, 32, 48];

function html(svg, size) {
  return `<!doctype html><html><head><meta charset="utf-8">
<style>
  @import url("${FONT_CSS}");
  html, body { margin: 0; padding: 0; background: transparent; }
  svg { display: block; width: ${size}px; height: ${size}px; }
</style></head><body>${svg}</body></html>`;
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });

  /** Render one SVG to a PNG buffer of exactly size x size. */
  async function render(svg, size, transparent) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(html(svg, size), { waitUntil: "networkidle" });
    const ok = await page.evaluate(async () => {
      await document.fonts.load("600 100px Fraunces", "27");
      await document.fonts.ready;
      return document.fonts.check("600 100px Fraunces", "27");
    });
    if (!ok) throw new Error("Fraunces did not load (network needed for Google Fonts)");
    return page.screenshot({
      clip: { x: 0, y: 0, width: size, height: size },
      omitBackground: transparent,
      type: "png",
    });
  }

  for (const job of jobs) {
    const png = await render(job.svg, job.size, job.transparent);
    await writeFile(job.out, png);
    console.log(`wrote ${job.out.replace(root + "/", "")} (${job.size}x${job.size})`);
  }

  // favicon.ico with embedded PNGs (supported by every current browser).
  const pngs = [];
  for (const size of faviconSizes) pngs.push(await render(anySvg, size, true));
  const icoPath = join(root, "app", "favicon.ico");
  await writeFile(icoPath, buildIco(pngs, faviconSizes));
  console.log(`wrote app/favicon.ico (${faviconSizes.join("/")})`);
} finally {
  await browser.close();
}

/** Pack PNG buffers into an ICO container. */
function buildIco(pngs, sizes) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(pngs.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngs.length;
  pngs.forEach((png, i) => {
    const e = Buffer.alloc(16);
    const s = sizes[i] >= 256 ? 0 : sizes[i];
    e.writeUInt8(s, 0); // width
    e.writeUInt8(s, 1); // height
    e.writeUInt8(0, 2); // palette
    e.writeUInt8(0, 3); // reserved
    e.writeUInt16LE(1, 4); // colour planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += png.length;
    entries.push(e);
  });
  return Buffer.concat([header, ...entries, ...pngs]);
}

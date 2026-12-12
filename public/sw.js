/* Ember service worker — hand-written, no dependencies.
 *
 * Goal: after the first visit the app opens instantly and works fully offline.
 *
 *   /_next/static/*        cache-first (content-hashed, immutable)
 *   navigations (HTML)     stale-while-revalidate, keyed by pathname (no query)
 *   RSC fetches            network-first, cache fallback, keyed by full URL
 *   other same-origin GET  stale-while-revalidate (icons, manifest, fonts...)
 *
 * Bump VERSION to drop every old cache on the next activation.
 */
const VERSION = "ember-v3";
const PAGES = `${VERSION}-pages`; // HTML documents, keyed by pathname
const STATIC = `${VERSION}-static`; // /_next/static/* (immutable)
const RUNTIME = `${VERSION}-runtime`; // RSC payloads, icons, manifest, misc

const SHELL_PAGES = ["/", "/year", "/settings"];
const SHELL_ASSETS = [
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Only cache complete, same-origin-ish successful responses. */
function cacheable(res) {
  return res && res.ok && res.status === 200 && res.type !== "opaqueredirect" && res.type !== "opaque";
}

/**
 * Safari refuses to use a response with `redirected: true` for a navigation.
 * Re-wrap the body in a fresh Response, which drops the redirected flag.
 */
async function unredirect(res) {
  if (!res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

/** Extract same-origin /_next/static asset URLs referenced by an HTML page. */
function findStaticAssets(html) {
  const found = new Set();
  // Un-escape "\/" (inline flight JSON), then grab src/href/string references.
  const text = html.replace(/\\\//g, "/");
  for (const m of text.matchAll(/\/_next\/static\/[^"'\s()<>\\]+/g)) found.add(m[0]);
  // Bare "static/chunks/xyz.js" strings (Next's chunk lists in the flight data).
  for (const m of text.matchAll(/["'](static\/(?:chunks|css|media)\/[^"'\s\\]+)\\?["']/g)) {
    found.add(`/_next/${m[1]}`);
  }
  // Keep only things that look like real files (skip template fragments).
  return [...found].filter((u) => /\.[a-z0-9]+$/i.test(u.split("?")[0]));
}

/** Fetch and store any of `urls` that are not already in the STATIC cache. */
async function cacheMissingStatic(urls) {
  const cache = await caches.open(STATIC);
  await Promise.all(
    urls.map(async (url) => {
      if (await cache.match(url)) return;
      try {
        const res = await fetch(url, { cache: "no-cache" });
        if (cacheable(res)) await cache.put(url, res);
      } catch {
        /* best effort */
      }
    }),
  );
}

/**
 * Fetch an HTML page fresh, prime every static asset it references, and only
 * then store the HTML — so cached HTML never points at uncached chunks.
 */
async function fetchAndCachePage(pathname, init) {
  const res = await unredirect(await fetch(pathname, init));
  if (!cacheable(res)) return res;
  const html = await res.clone().text();
  await cacheMissingStatic(findStaticAssets(html));
  const pages = await caches.open(PAGES);
  await pages.put(pathname, res.clone());
  return res;
}

const isRSC = (req, url) => req.headers.get("RSC") === "1" || url.searchParams.has("_rsc");

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const runtime = await caches.open(RUNTIME);
      await Promise.all([
        ...SHELL_PAGES.map((p) =>
          fetchAndCachePage(p, { cache: "reload", credentials: "same-origin" }).catch(() => {}),
        ),
        ...SHELL_ASSETS.map(async (u) => {
          try {
            const res = await fetch(u, { cache: "reload" });
            if (cacheable(res)) await runtime.put(u, res);
          } catch {
            /* best effort */
          }
        }),
      ]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([PAGES, STATIC, RUNTIME]);
      for (const key of await caches.keys()) {
        if (!keep.has(key)) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

// ---------------------------------------------------------------------------
// Fetch routing
// ---------------------------------------------------------------------------

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(req));
  } else if (req.mode === "navigate") {
    event.respondWith(navigation(event, url));
  } else if (isRSC(req, url)) {
    event.respondWith(rscNetworkFirst(req));
  } else if (url.pathname.startsWith("/_next/")) {
    // Dev/HMR, image optimizer, etc.: leave to the network.
    return;
  } else {
    event.respondWith(staleWhileRevalidate(event, req));
  }
});

/** (a) Immutable build assets. */
async function cacheFirst(req) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (cacheable(res)) await cache.put(req, res.clone());
  return res;
}

/** (b) HTML navigations: cached copy instantly, refresh in the background. */
async function navigation(event, url) {
  const pathname = url.pathname;
  const pages = await caches.open(PAGES);
  const cached = await pages.match(pathname);

  const refresh = fetchAndCachePage(pathname, { cache: "no-cache", credentials: "same-origin" });

  if (cached) {
    event.waitUntil(refresh.catch(() => {}));
    return cached;
  }
  try {
    return await refresh;
  } catch {
    return (await pages.match("/")) || Response.error();
  }
}

/** (c) RSC payloads for client-side navigation/prefetch. */
async function rscNetworkFirst(req) {
  const cache = await caches.open(RUNTIME);
  try {
    const res = await fetch(req);
    if (cacheable(res)) await cache.put(req.url, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req.url);
    // Response.error() makes Next fall back to a hard navigation, which we serve from cache.
    return hit || Response.error();
  }
}

/** (d) Icons, manifest, fonts and other same-origin static files. */
async function staleWhileRevalidate(event, req) {
  const cache = await caches.open(RUNTIME);
  const cached = await cache.match(req, { ignoreSearch: true });
  const network = fetch(req).then(async (res) => {
    if (cacheable(res)) await cache.put(req, res.clone());
    return res;
  });
  if (cached) {
    event.waitUntil(network.catch(() => {}));
    return cached;
  }
  return network;
}

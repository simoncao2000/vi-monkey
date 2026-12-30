/* global CACHE, FILES, SHELL */
// The service worker: it lets the site open without a network. generators/site/build-pages.ts puts the values of the three names
// above in front of this file and writes it to dist/sw.js.

const NAME = "vi-monkey-";

addEventListener("install", (event) => {
  skipWaiting();
  event.waitUntil(caches.open(NAME + CACHE).then((cache) => cache.addAll(FILES)));
});

addEventListener("activate", (event) => {
  const old = (key) => key.startsWith(NAME) && key !== NAME + CACHE;
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter(old).map((key) => caches.delete(key)))));
});

// Some hosts answer with "Vary: Origin". The browser asks for scripts and fonts with an origin, and addAll did not.
const saved = (request) => caches.match(request, { ignoreVary: true });

/** Saves the assets that FILES leaves out once they are used. */
async function fetchAndSave(request) {
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(NAME + CACHE);
    // Without room for it, the page still gets the asset.
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}
/** A build gives a changed asset another name, so a saved one is never out of date. */
const asset = async (request) => (await saved(request)) ?? fetchAndSave(request);

/**
 * The newest page, or without a network the empty one, which the app then fills.
 * shortcut: a very slow network holds up the page, race it with a timer when readers notice.
 */
const page = (request) =>
  fetch(request).catch(
    async () =>
      (await saved(request)) ??
      (request.mode === "navigate"
        ? new Response(SHELL, { headers: { "content-type": "text/html; charset=utf-8" } })
        : Response.error()),
  );

addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== location.origin) return;
  event.respondWith(pathname.startsWith("/assets/") ? asset(request) : page(request));
});

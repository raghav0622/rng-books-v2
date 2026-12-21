// RNG Books offline support. Pages: network first, last copy when offline.
// Built files (/_next/static, fonts, icons) never change at a URL: cache first.
const CACHE = "rng-books-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

const isStatic = (url) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/font-Roboto/") ||
  /\.(png|svg|ico|webmanifest)$/.test(url.pathname);

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Firebase, Google sign-in and every other site go straight to the network.
  if (url.origin !== self.location.origin) return;

  if (isStatic(url)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        // Every page is drawn in the browser, so any saved page can start the app.
        .catch(() =>
          caches
            .match(request)
            .then((hit) => hit || caches.match("/"))
            .then((hit) => hit || caches.open(CACHE).then((cache) => cache.keys().then((keys) => (keys[0] ? cache.match(keys[0]) : Response.error()))))
        )
    );
  }
});

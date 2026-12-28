/*
 * RNG Books service worker: opens the app from this device, works without
 * internet, shows reminders, and takes what is shared from other apps.
 *
 * It is served as /sw.js with the build's name in it (app/sw.js/route.ts), so the
 * browser sees a new deployment by itself, at every opening of the app.
 * - One empty page opens every address; the app draws the rest (screens/AppPages.tsx).
 *   Once the whole build is on this device the page comes from here, without waiting.
 * - A new build takes over only when all of it is here. The next page change in
 *   an open window, or the next opening, then shows it.
 * - Files (/_next/static, fonts) never change at an address: saved copy first.
 * - The books are kept by the app itself; nothing of them is stored here.
 */
const BUILD = "__BUILD__";
const FILES = "rng-files-2";
const PAGES = "rng-pages-" + BUILD;
const NOTES = "rng-notes";
const SHARED = "rng-shared";
const EXTRA = [
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/badge-96.png",
  "/font-pdf/anek-text-1.ttf",
  "/font-pdf/anek-bold-1.ttf",
];

/* ---------- the page ---------- */

const isApp = (url) => /^\/(docs\/?|company\/.*)?$/.test(url.pathname);
/** The page as it came last, and the same once every file it needs is here too. */
const PAGE = "/__page";
const WHOLE = "/__whole";
const WEEK = 7 * 24 * 60 * 60 * 1000;

/** The page's text, or nothing when the server is at another build already. */
async function ownPage(response) {
  const html = response.ok ? await response.text() : "";
  return html.includes('data-build="' + BUILD + '"') ? html : null;
}

const keepPage = async (name, html) =>
  (await caches.open(PAGES)).put(name, new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "x-at": String(Date.now()) } }));

async function openPage(event) {
  const pages = await caches.open(PAGES);
  const whole = await pages.match(WHOLE);
  // Once a week the server is asked first, so nobody stays on an old version for good.
  if (whole && Date.now() - Number(whole.headers.get("x-at")) < WEEK) return whole;

  const saved = async () => whole || (await pages.match(PAGE));
  const network = fetch(event.request).then(async (response) => {
    const copy = response.clone();
    event.waitUntil(ownPage(copy).then((html) => html && keepPage(whole ? WHOLE : PAGE, html)).catch(() => undefined));
    return response.status < 500 ? response : (await saved()) || response;
  });
  // Weak signal: after a few seconds the saved page is better than a blank screen.
  const slow = new Promise((resolve) => setTimeout(resolve, 3500)).then(saved);
  try {
    return await Promise.race([network, slow.then((page) => page || network)]);
  } catch {
    return (
      (await saved()) ||
      new Response(
        "<!doctype html><meta name=viewport content='width=device-width'><title>RNG Books</title><body style='font-family:system-ui;padding:32px;color:#2C2824;background:#fff'><h1 style='font-size:20px'>No internet</h1><p>Open RNG Books once with internet; after that it works without.</p><button onclick='location.reload()' style='border:0;border-radius:14px;padding:13px 22px;font:600 15px system-ui;background:#655D54;color:#fff'>Try again</button>",
        { status: 503, headers: { "content-type": "text/html; charset=utf-8" } }
      )
    );
  }
}

/* ---------- files ---------- */

const neverChanges = (url) => url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/font-pdf/");

/** "[id]" in a file name is asked for as "%5Bid%5D": one spelling for both. */
const fileKey = (url) => decodeURIComponent(url.pathname);

async function openFile(event, url) {
  const cache = await caches.open(FILES);
  const hit = await cache.match(fileKey(url));
  const load = () =>
    fetch(event.request).then((response) => {
      if (response.status === 200) event.waitUntil(cache.put(fileKey(url), response.clone()).catch(() => undefined));
      return response;
    });
  if (hit) {
    // Icons and the manifest can change: show the saved one, fetch the new one.
    if (!neverChanges(url)) event.waitUntil(load().catch(() => undefined));
    return hit;
  }
  const response = await load();
  // Neither here nor on the server any more: the saved page would not open without it.
  if (response.status === 404 && neverChanges(url)) await caches.delete(PAGES);
  return response;
}

/* ---------- the readers for PDFs and pictures ---------- */

/** Several MB: fetched when first used, kept over new builds. The version is in the address. */
const READERS = "rng-readers";
const isReader = (url) => url.pathname.startsWith("/readers/");

async function keepReader(cache, path, response) {
  await cache.put(path, response);
  // "/readers/pdf-6.5.438/pdf.js": an older "pdf-…" is not asked for any more.
  const folder = path.split("/")[2];
  for (const request of await cache.keys()) {
    const other = new URL(request.url).pathname.split("/")[2];
    if (other !== folder && other.split("-")[0] === folder.split("-")[0]) await cache.delete(request.url);
  }
}

async function openReader(event, url) {
  const cache = await caches.open(READERS);
  const hit = await cache.match(url.pathname);
  if (hit) return hit;
  const response = await fetch(event.request);
  if (response.status === 200) event.waitUntil(keepReader(cache, url.pathname, response.clone()).catch(() => undefined));
  return response;
}

/* ---------- the whole app on this device ---------- */

/** The files of the newest build that is here whole, and of the one before it. */
const LISTS = "/__lists";
const readLists = async () => {
  const hit = await (await caches.open(FILES)).match(LISTS);
  return hit ? hit.json() : {};
};

/** Brings this build whole to the device; tells whether it is. */
async function saveApp() {
  if (await (await caches.open(PAGES)).match(WHOLE)) return true;
  const list = await fetch("/_next/static/app-files-" + BUILD + ".json").then((response) => (response.ok ? response.json() : null));
  const html = await fetch("/", { cache: "no-store" }).then(ownPage);
  if (!list || !html) return false;

  const files = await caches.open(FILES);
  const here = new Set((await files.keys()).map((request) => fileKey(new URL(request.url))));
  const missing = [...list, ...EXTRA].filter((path) => !here.has(path));
  let whole = true;
  for (let i = 0; i < missing.length; i += 6) {
    await Promise.all(missing.slice(i, i + 6).map((path) => files.add(path).catch(() => (whole = whole && EXTRA.includes(path)))));
  }
  if (!whole) return false;

  const before = await readLists();
  if (before.build !== BUILD) {
    // A window still open on the version before may ask for its files: only what is older goes.
    const lists = { build: BUILD, now: [...list, ...EXTRA], last: before.now || [] };
    const needed = new Set([...lists.now, ...lists.last]);
    await Promise.all([...here].filter((path) => path !== LISTS && !needed.has(path)).map((path) => files.delete(path)));
    await files.put(LISTS, new Response(JSON.stringify(lists)));
  }
  await keepPage(WHOLE, html);
  return true;
}

async function install() {
  const sparing = self.navigator.connection && self.navigator.connection.saveData;
  if (self.registration.active && (await readLists()).build) {
    // The version before goes on until this one is here; the browser tries again at the next opening.
    if (!(await saveApp())) throw new Error("The new version could not be saved");
  } else if (!sparing) {
    await saveApp().catch(() => false);
  }
  await self.skipWaiting();
}

/** Kept short: until it is over, whatever the app asks for waits. */
async function activate() {
  await self.clients.claim();
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  windows.forEach((client) => client.postMessage({ type: "version", build: BUILD }));

  for (const name of await caches.keys()) {
    if (name.startsWith("rng-books-") || (name.startsWith("rng-pages-") && name !== PAGES)) await caches.delete(name);
  }
}

/* ---------- shared from another app ---------- */

/** Keeps the shared files on this device until New entry takes them (sharedFiles.ts). */
async function receiveShare(request) {
  try {
    const files = (await request.formData()).getAll("files").filter((file) => file.size);
    await caches.delete(SHARED);
    const box = await caches.open(SHARED);
    for (let i = 0; i < files.length; i += 1) {
      const headers = { "content-type": files[i].type, "x-name": encodeURIComponent(files[i].name), "x-at": String(Date.now()) };
      await box.put("/__shared/" + i, new Response(files[i], { headers }));
    }
  } catch {
    // The form opens all the same and says that nothing came.
  }
  return Response.redirect(self.location.origin + "/?do=shared", 303);
}

/* ---------- reminders ---------- */

const HOUR = 60 * 60 * 1000;
/** A reminder nobody could show in time is dropped after this long. */
const LATE = 20 * HOUR;

const readNotes = async () => {
  const hit = await (await caches.open(NOTES)).match("/__reminders");
  return hit ? hit.json() : { scopes: {}, shown: [] };
};
const writeNotes = async (notes) =>
  (await caches.open(NOTES)).put("/__reminders", new Response(JSON.stringify(notes)));

// One at a time: two open windows must not show the same reminder twice.
let line = Promise.resolve();
const inLine = (job) => (line = line.then(job, job));

async function showDue() {
  if (!self.Notification || Notification.permission !== "granted") return;
  const notes = await readNotes();
  const now = Date.now();
  const due = Object.values(notes.scopes)
    .flat()
    .filter((item) => item.at <= now && now < (item.until || item.at + LATE) && !notes.shown.includes(item.id));
  if (!due.length) return;
  notes.shown = [...notes.shown, ...due.map((item) => item.id)].slice(-200);
  await writeNotes(notes);
  for (const item of due) {
    await self.registration.showNotification(item.title, {
      body: item.body,
      tag: item.id,
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      timestamp: item.at,
      data: { url: item.url },
      actions: item.action ? [{ action: "open", title: item.action }] : [],
    });
  }
}

async function openFrom(url) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const open = windows.find((client) => client.focused) || windows[0];
  if (open) {
    // The app goes there itself, so nothing typed in another form is lost.
    open.postMessage({ type: "open", url });
    return open.focus();
  }
  return self.clients.openWindow(url);
}

/* ---------- events ---------- */

self.addEventListener("install", (event) => event.waitUntil(install()));
self.addEventListener("activate", (event) => event.waitUntil(activate()));

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method === "POST" && url.origin === self.location.origin && url.pathname === "/share") {
    event.respondWith(receiveShare(request));
    return;
  }
  if (request.method !== "GET") return;
  // Firebase, Google sign-in and every other site go straight to the network.
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    if (isApp(url)) event.respondWith(openPage(event));
  } else if (isReader(url)) event.respondWith(openReader(event, url));
  else if (neverChanges(url) || EXTRA.includes(url.pathname)) event.respondWith(openFile(event, url));
});

self.addEventListener("message", (event) => {
  const message = event.data || {};
  if (message.type === "save-app") event.waitUntil(saveApp().catch(() => false));
  if (message.type === "check") event.waitUntil(inLine(showDue));
  if (message.type === "reminders") {
    event.waitUntil(
      inLine(async () => {
        const notes = await readNotes();
        notes.scopes[message.scope] = message.items;
        await writeNotes(notes);
        await showDue();
      })
    );
  }
  if (message.type === "forget") {
    event.waitUntil(
      inLine(async () => {
        const notes = await readNotes();
        for (const scope of Object.keys(notes.scopes)) if (scope.startsWith(message.scope)) delete notes.scopes[scope];
        await writeNotes(notes);
      })
    );
  }
});

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "reminders") event.waitUntil(inLine(showDue));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openFrom((event.notification.data && event.notification.data.url) || "/"));
});

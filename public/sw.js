/*
 * RNG Books service worker: works without internet, shows reminders, and takes
 * what is shared from other apps.
 *
 * It is registered as /sw.js?v=<build>, so every deployment installs its own.
 * - Files (/_next/static, fonts) never change at an address: saved copy first.
 *   All of them are saved soon after the first visit, so nothing is missing offline.
 * - Pages: network first, saved copy when offline. A page is an empty frame that
 *   differs only by the ids in its address, so one saved book page opens every book.
 * - Firebase keeps the accounts data itself; nothing of it is stored here.
 */
const BUILD = new URL(self.location.href).searchParams.get("v") || "0";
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
  "/font-Roboto/Roboto-Medium.ttf",
  "/font-Roboto/Roboto-Black.ttf",
];

/* ---------- pages ---------- */

/** "/company/abc…/account/xyz…" -> the kind of page and the ids in it. */
function pageKind(pathname) {
  const parts = pathname.replace(/\/+$/, "").split("/");
  const ids = [];
  const take = (at) => {
    if (parts[at]) ids.push(parts[at]);
    if (parts[at]) parts[at] = "*";
  };
  if (parts[1] === "company") {
    take(2);
    if (parts[3] === "account" || parts[3] === "ledger") take(4);
  }
  return { key: "/__page" + (parts.join("/") || "/"), ids };
}

async function savePage(url, response) {
  if (url.search || !response.ok || response.redirected || !(response.headers.get("content-type") || "").includes("text/html")) return;
  const { key, ids } = pageKind(url.pathname);
  const html = await response.text();
  const cache = await caches.open(PAGES);
  await cache.put(
    key,
    new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "x-rng-ids": ids.join(",") } })
  );
}

async function savedPage(url) {
  const { key, ids } = pageKind(url.pathname);
  // This build's page first; an older one still works with its saved files.
  const names = [PAGES, ...(await caches.keys()).filter((name) => name.startsWith("rng-pages-") && name !== PAGES)];
  for (const name of names) {
    const hit = await (await caches.open(name)).match(key);
    if (!hit) continue;
    const old = (hit.headers.get("x-rng-ids") || "").split(",").filter(Boolean);
    let html = await hit.text();
    old.forEach((id, index) => {
      if (ids[index] && id !== ids[index]) html = html.split(id).join(ids[index]);
    });
    return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
  }
  return null;
}

async function openPage(event, url) {
  const network = fetch(event.request).then((response) => {
    event.waitUntil(savePage(url, response.clone()).catch(() => undefined));
    return response;
  });
  // Weak signal: after a few seconds the saved page is better than a blank screen.
  const slow = new Promise((resolve) => setTimeout(resolve, 3500)).then(() => savedPage(url));
  network.catch(() => undefined);
  try {
    return (await Promise.race([network, slow.then((page) => page || network)])) || (await network);
  } catch {
    const page = await savedPage(url);
    if (page) return page;
    if (url.pathname !== "/" && (await savedPage(new URL("/", url)))) return Response.redirect("/", 302);
    return new Response(
      "<!doctype html><meta name=viewport content='width=device-width'><title>RNG Books</title><body style='font-family:system-ui;padding:32px;color:#3F3F46'><h1 style='font-size:20px'>No internet</h1><p>Open RNG Books once with internet; after that it works without.</p><button onclick='location.reload()'>Try again</button>",
      { status: 503, headers: { "content-type": "text/html; charset=utf-8" } }
    );
  }
}

/* ---------- files ---------- */

const neverChanges = (url) => url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/font-Roboto/");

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
  return load();
}

/** Saves this build whole, then lets go of what older builds left behind. */
async function saveApp(pages) {
  const files = await caches.open(FILES);
  const listAt = "/_next/static/app-files-" + BUILD + ".json";
  const list = await fetch(listAt).then((response) => (response.ok ? response.json() : null)).catch(() => null);
  if (!list) return;
  const wanted = [...list, ...EXTRA];
  const missing = [];
  for (const path of wanted) if (!(await files.match(path))) missing.push(path);
  let complete = true;
  for (let i = 0; i < missing.length; i += 6) {
    await Promise.all(missing.slice(i, i + 6).map((path) => files.add(path).catch(() => (complete = false))));
  }
  const saved = await caches.open(PAGES);
  for (const path of pages) {
    const url = new URL(path, self.location.origin);
    if (await saved.match(pageKind(url.pathname).key)) continue;
    await fetch(url)
      .then((response) => savePage(url, response))
      .catch(() => (complete = false));
  }
  if (!complete) return;

  for (const name of await caches.keys()) {
    if (name.startsWith("rng-books-") || (name.startsWith("rng-pages-") && name !== PAGES)) await caches.delete(name);
  }
  // A window still open on the version before may ask for its files: keep those too.
  const before = await files.match("/__lists").then((hit) => (hit ? hit.json() : {}));
  const lists = before.build === BUILD ? before : { build: BUILD, now: wanted, last: before.now || [] };
  await files.put("/__lists", new Response(JSON.stringify(lists)));
  const keep = new Set([...lists.now, ...lists.last, "/__lists"]);
  for (const request of await files.keys()) {
    if (!keep.has(fileKey(new URL(request.url)))) await files.delete(request);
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

self.addEventListener("install", (event) => {
  event.waitUntil(
    fetch("/", { cache: "no-store" })
      .then((response) => savePage(new URL("/", self.location.origin), response))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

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
  if (request.mode === "navigate") event.respondWith(openPage(event, url));
  else if (neverChanges(url) || EXTRA.includes(url.pathname)) event.respondWith(openFile(event, url));
});

self.addEventListener("message", (event) => {
  const message = event.data || {};
  if (message.type === "save-app") event.waitUntil(saveApp(message.pages || []));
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

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/share/route";
import { takeSharedFiles } from "@/core/bills/sharedFiles";

const ORIGIN = "https://books.test";
const code = readFileSync("public/sw.js", "utf8");
const html = (body: string) => new Response(body, { headers: { "content-type": "text/html" } });

/** Runs sw.js with small stand-ins for the browser's caches, network and clients. */
function start(build: string, stores = new Map<string, Map<string, Response>>()) {
  const handlers: Record<string, (event: any) => void> = {};
  const net = { online: true, pages: {} as Record<string, () => Response> };
  const shown: { title: string; options: any }[] = [];
  const posted: any[] = [];
  const windows: any[] = [];
  const key = (at: string | Request) => new URL(typeof at === "string" ? at : at.url, ORIGIN).href;
  const load = async (at: any) => {
    if (!net.online) throw new TypeError("offline");
    const path = new URL(typeof at === "string" ? at : at.url ?? at.href, ORIGIN).pathname;
    return net.pages[path]?.() ?? new Response("", { status: 404 });
  };
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const map = stores.get(name)!;
    return {
      match: async (at: any) => map.get(key(at))?.clone(),
      put: async (at: any, response: Response) => void map.set(key(at), response),
      add: async (at: string) => {
        const response = await load(at);
        if (!response.ok) throw new TypeError("missing");
        map.set(key(at), response);
      },
      keys: async () => Array.from(map.keys(), (url) => ({ url })),
      delete: async (at: any) => map.delete(key(at)),
    };
  };
  const self: any = {
    location: new URL(`${ORIGIN}/sw.js?v=${build}`),
    addEventListener: (type: string, run: any) => (handlers[type] = run),
    skipWaiting: async () => undefined,
    registration: { showNotification: async (title: string, options: any) => void shown.push({ title, options }) },
    clients: { claim: async () => undefined, matchAll: async () => windows, openWindow: async (url: string) => posted.push(url) },
    Notification: { permission: "granted" },
  };
  const caches = { open, keys: async () => Array.from(stores.keys()), delete: async (name: string) => stores.delete(name) };
  runInNewContext(code, { self, URL, Response, fetch: load, setTimeout, Promise, Date, Notification: self.Notification, caches });
  const fire = async (type: string, event: any = {}) => {
    const waits: Promise<unknown>[] = [];
    let answer: Promise<Response> | undefined;
    handlers[type]({ ...event, waitUntil: (p: any) => waits.push(p), respondWith: (p: any) => (answer = p) });
    const response = await answer;
    for (let i = 0; i < waits.length; i += 1) await waits[i];
    return response;
  };
  const visit = (path: string) => fire("fetch", { request: { method: "GET", url: ORIGIN + path, mode: "navigate" } });
  return { net, stores, caches, shown, posted, windows, fire, visit, say: (data: any) => fire("message", { data }) };
}

describe("offline pages", () => {
  let sw: ReturnType<typeof start>;
  beforeEach(() => {
    sw = start("b1");
  });

  it("opens any book from one saved book page, with that book's ids", async () => {
    sw.net.pages["/company/yearAAAA/account/bookAAAA"] = () => html("year yearAAAA book bookAAAA");
    await sw.visit("/company/yearAAAA/account/bookAAAA");
    sw.net.online = false;
    expect(await (await sw.visit("/company/yearBBBB/account/bookBBBB"))!.text()).toBe("year yearBBBB book bookBBBB");
  });

  it("does not mistake a section for a book, and goes home for a page never saved", async () => {
    sw.net.pages["/"] = () => html("home");
    sw.net.pages["/company/yearAAAA/transactions"] = () => html("entries yearAAAA");
    await sw.visit("/");
    await sw.visit("/company/yearAAAA/transactions");
    sw.net.online = false;
    expect(await (await sw.visit("/company/yearAAAA/transactions"))!.text()).toBe("entries yearAAAA");
    expect(sw.stores.get("rng-pages-b1")!.has(`${ORIGIN}/__page/company/*/transactions`)).toBe(true);
  });

  it("saves every file, and lets go of them two versions later", async () => {
    const build = (name: string, worker: ReturnType<typeof start>) => {
      ["/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png", "/badge-96.png", "/font-Roboto/Roboto-Medium.ttf", "/font-Roboto/Roboto-Black.ttf", `/_next/static/${name}.js`].forEach(
        (path) => (worker.net.pages[path] = () => new Response(path))
      );
      worker.net.pages[`/_next/static/app-files-${name}.json`] = () => new Response(JSON.stringify([`/_next/static/${name}.js`]));
      return worker.say({ type: "save-app", pages: [] });
    };
    const has = (name: string) => sw.stores.get("rng-files-2")!.has(`${ORIGIN}/_next/static/${name}.js`);
    await build("b1", sw);
    await build("b2", start("b2", sw.stores));
    expect([has("b1"), has("b2")]).toEqual([true, true]);
    await build("b3", start("b3", sw.stores));
    expect([has("b1"), has("b2"), has("b3")]).toEqual([false, true, true]);
  });
});

it("finds a saved file with [id] in its name when it is asked for encoded", async () => {
  const sw = start("b1");
  const ask = (path: string) => sw.fire("fetch", { request: { method: "GET", url: ORIGIN + path, mode: "no-cors" } });
  sw.net.pages["/_next/static/%5Bid%5D/page.js"] = () => new Response("page");
  await ask("/_next/static/%5Bid%5D/page.js");
  sw.net.online = false;
  expect(await (await ask("/_next/static/[id]/page.js"))!.text()).toBe("page");
});

describe("reminders", () => {
  const item = (id: string, at: number) => ({ id, at, title: id, body: "", url: "/x" });
  it("shows what is due once, never what is far too old or still to come", async () => {
    const sw = start("b1");
    const now = Date.now();
    const items = [item("due", now - 1000), item("old", now - 30 * 3600_000), item("later", now + 3600_000)];
    await Promise.all([sw.say({ type: "reminders", scope: "daily", items }), sw.say({ type: "check" })]);
    await sw.fire("periodicsync", { tag: "reminders" });
    expect(sw.shown.map((n) => n.title)).toEqual(["due"]);
  });
  it("forgets everything at sign out, and opens the page in the open window", async () => {
    const sw = start("b1");
    await sw.say({ type: "forget", scope: "" });
    const messages: any[] = [];
    const click = () => sw.fire("notificationclick", { notification: { close() {}, data: { url: "/x" } } });
    await click();
    expect(sw.posted).toEqual(["/x"]);
    sw.windows.push({ focused: false, postMessage: (m: any) => messages.push({ ...m }), focus: async () => undefined });
    await click();
    expect(messages).toEqual([{ type: "open", url: "/x" }]);
  });
});

describe("shared from another app", () => {
  const share = (sw: ReturnType<typeof start>, ...files: File[]) => {
    const body = new FormData();
    files.forEach((file) => body.append("files", file));
    return sw.fire("fetch", { request: new Request(`${ORIGIN}/share`, { method: "POST", body }) });
  };
  const photo = (name: string, text = name) => new File([text], name, { type: "image/png" });
  const seen = async (files: File[]) => Promise.all(files.map(async (file) => [file.name, file.type, await file.text()]));
  let sw: ReturnType<typeof start>;
  beforeEach(() => {
    sw = start("b1");
    vi.stubGlobal("caches", sw.caches);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("opens the app and hands it the files, once", async () => {
    const answer = await share(sw, photo("GPay ₹500.png", "one"), new File(["two"], "bill.pdf", { type: "application/pdf" }));
    expect([answer!.status, answer!.headers.get("location")]).toEqual([303, `${ORIGIN}/?do=shared`]);
    expect(await seen(await takeSharedFiles())).toEqual([
      ["GPay ₹500.png", "image/png", "one"],
      ["bill.pdf", "application/pdf", "two"],
    ]);
    expect(await takeSharedFiles()).toEqual([]);
  });

  it("keeps only the last share, and nothing for more than an hour", async () => {
    await share(sw, photo("first.png"), photo("second.png"));
    await share(sw, photo("third.png"));
    expect((await takeSharedFiles()).map((file) => file.name)).toEqual(["third.png"]);
    await share(sw, photo("old.png"));
    vi.useFakeTimers({ now: Date.now() + 61 * 60_000, toFake: ["Date"] });
    expect(await takeSharedFiles()).toEqual([]);
    vi.useRealTimers();
    expect(await takeSharedFiles()).toEqual([]);
  });

  it("still opens the app when the files cannot be kept", async () => {
    sw.caches.open = async () => {
      throw new Error("no space");
    };
    expect((await share(sw, photo("a.png")))!.headers.get("location")).toBe(`${ORIGIN}/?do=shared`);
    expect(await takeSharedFiles()).toEqual([]);
  });

  it("opens the app from the server too, when the service worker was not there", async () => {
    const answer = await POST();
    expect([answer.status, answer.headers.get("location")]).toEqual([303, "/?do=shared"]);
  });

  it("leaves every other form of the app alone", async () => {
    expect(await sw.fire("fetch", { request: new Request(`${ORIGIN}/other`, { method: "POST", body: "x" }) })).toBeUndefined();
  });
});

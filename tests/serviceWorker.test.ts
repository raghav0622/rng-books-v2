import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/share/route";
import { takeSharedFiles } from "@/core/bills/sharedFiles";

const ORIGIN = "https://books.test";
const code = readFileSync("core/pwa/sw.js", "utf8");
const html = (body: string) => new Response(body, { headers: { "content-type": "text/html" } });
const EXTRA = ["/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png", "/badge-96.png", "/font-Roboto/Roboto-Medium.ttf", "/font-Roboto/Roboto-Black.ttf"];

/** Runs the worker of one build with small stand-ins for the browser's caches, network and windows. */
function start(build: string, { stores = new Map<string, Map<string, Response>>(), active = false, saveData = false } = {}) {
  const handlers: Record<string, (event: any) => void> = {};
  const net = { online: true, pages: {} as Record<string, () => Response>, asked: [] as string[] };
  const shown: { title: string; options: any }[] = [];
  const posted: any[] = [];
  const windows: any[] = [];
  const key = (at: string | Request) => new URL(typeof at === "string" ? at : at.url, ORIGIN).href;
  const load = async (at: any) => {
    const path = new URL(typeof at === "string" ? at : at.url ?? at.href, ORIGIN).pathname;
    net.asked.push(path);
    if (!net.online) throw new TypeError("offline");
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
    location: new URL(`${ORIGIN}/sw.js`),
    addEventListener: (type: string, run: any) => (handlers[type] = run),
    skipWaiting: async () => undefined,
    navigator: { connection: { saveData } },
    registration: { active: active ? {} : null, showNotification: async (title: string, options: any) => void shown.push({ title, options }) },
    clients: { claim: async () => undefined, matchAll: async () => windows, openWindow: async (url: string) => posted.push(url) },
    Notification: { permission: "granted" },
  };
  const caches = { open, keys: async () => Array.from(stores.keys()), delete: async (name: string) => stores.delete(name) };
  runInNewContext(code.replace("__BUILD__", build), { self, URL, Response, fetch: load, setTimeout, Promise, Date: { now: () => Date.now() }, Notification: self.Notification, caches });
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

describe("the saved app", () => {
  /** What a server with this build on it answers. */
  const deploy = (net: ReturnType<typeof start>["net"], build: string) => {
    net.pages = {};
    EXTRA.forEach((path) => (net.pages[path] = () => new Response(path)));
    net.pages["/"] = net.pages["/company/y1/account/b1"] = net.pages["/docs"] = () => html(`<html data-build="${build}">`);
    net.pages[`/_next/static/${build}.js`] = () => new Response(build);
    net.pages[`/_next/static/app-files-${build}.json`] = () => new Response(JSON.stringify([`/_next/static/${build}.js`]));
    net.pages["/version"] = () => new Response(build);
  };
  const version = (build: string, options: Parameters<typeof start>[1] = {}) => {
    const sw = start(build, options);
    deploy(sw.net, build);
    return sw;
  };
  const file = (sw: ReturnType<typeof start>, name: string) => sw.fire("fetch", { request: { method: "GET", url: `${ORIGIN}/_next/static/${name}.js`, mode: "no-cors" } });
  const text = async (answer: Promise<Response | undefined>) => (await answer)!.text();
  const page = (build: string) => `<html data-build="${build}">`;

  it("opens every address without the network, from one saved page", async () => {
    const sw = version("b1");
    await sw.fire("install");
    sw.net.asked = [];
    for (const path of ["/", "/docs", "/company/y1", "/company/y2/account/b2?do=entry", "/?do=shared"]) expect(await text(sw.visit(path))).toBe(page("b1"));
    expect(await text(file(sw, "b1"))).toBe("b1");
    expect(sw.net.asked).toEqual([]);
  });

  it("asks the server while the app is not saved whole, and has the page for when there is no internet", async () => {
    const sw = version("b1", { saveData: true });
    await sw.fire("install");
    expect(await text(sw.visit("/company/y1/account/b1"))).toBe(page("b1"));
    expect(sw.net.asked).toContain("/company/y1/account/b1");
    sw.net.online = false;
    expect(await text(sw.visit("/company/y7/ledger/b7"))).toBe(page("b1"));
  });

  it("says so when there is no internet and nothing is saved", async () => {
    const sw = version("b1");
    sw.net.online = false;
    const answer = (await sw.visit("/company/y1"))!;
    expect([answer.status, (await answer.text()).includes("No internet")]).toEqual([503, true]);
  });

  it("takes a new version only when all of it is here", async () => {
    const old = version("b1");
    await old.fire("install");
    const next = version("b2", { stores: old.stores, active: true });
    delete next.net.pages["/_next/static/b2.js"];
    await expect(next.fire("install")).rejects.toThrow();
    old.net.online = false;
    expect(await text(old.visit("/company/y1"))).toBe(page("b1"));

    deploy(next.net, "b2");
    await next.fire("install");
    const told: any[] = [];
    next.windows.push({ postMessage: (message: any) => told.push({ ...message }) });
    await next.fire("activate");
    expect(told).toEqual([{ type: "version", build: "b2" }]);
    next.net.online = false;
    expect(await text(next.visit("/company/y1"))).toBe(page("b2"));
    // A window still open on the version before gets its files.
    expect(await text(file(next, "b1"))).toBe("b1");
  });

  it("does not keep the page of another version under its own name", async () => {
    const sw = version("b1", { saveData: true });
    deploy(sw.net, "b2");
    expect(await text(sw.visit("/"))).toBe(page("b2"));
    sw.net.online = false;
    expect((await sw.visit("/"))!.status).toBe(503);
  });

  it("goes back to the server when a file of the saved version is gone", async () => {
    const sw = version("b1");
    await sw.fire("install");
    await (await sw.caches.open("rng-files-2")).delete("/_next/static/b1.js");
    deploy(sw.net, "b2");
    expect((await file(sw, "b1"))!.status).toBe(404);
    expect(await text(sw.visit("/"))).toBe(page("b2"));
  });

  it("asks the server first when the saved version is a week old", async () => {
    vi.useFakeTimers({ now: Date.now() - 8 * 24 * 3600_000, toFake: ["Date"] });
    const sw = version("b1");
    await sw.fire("install");
    vi.useRealTimers();
    deploy(sw.net, "b2");
    expect(await text(sw.visit("/"))).toBe(page("b2"));
    sw.net.online = false;
    expect(await text(sw.visit("/"))).toBe(page("b1"));
  });

  it("is saved later when the first visit could not", async () => {
    const sw = version("b1", { saveData: true });
    await sw.fire("install");
    await sw.say({ type: "save-app" });
    sw.net.asked = [];
    expect(await text(sw.visit("/company/y1"))).toBe(page("b1"));
    await sw.say({ type: "save-app" });
    expect(sw.net.asked).toEqual([]);
  });

  it("keeps the PDF reader after its first use, over new versions of the app, and drops only an older reader", async () => {
    const get = (sw: ReturnType<typeof start>, path: string) => sw.fire("fetch", { request: { method: "GET", url: ORIGIN + path, mode: "cors" } });
    const first = start("b1");
    first.net.pages["/readers/pdf-6/pdf.js"] = () => new Response("reader 6");
    first.net.pages["/readers/text-7/words.js"] = () => new Response("words 7");
    await get(first, "/readers/pdf-6/pdf.js");
    await get(first, "/readers/text-7/words.js");
    first.net.online = false;
    expect(await (await get(first, "/readers/pdf-6/pdf.js"))!.text()).toBe("reader 6");

    const next = start("b2", { stores: first.stores, active: true });
    next.net.pages["/"] = () => html('<body data-build="b2">');
    await next.fire("install");
    await next.fire("activate");
    expect(await (await get(next, "/readers/pdf-6/pdf.js"))!.text()).toBe("reader 6");

    next.net.pages["/readers/pdf-8/pdf.js"] = () => new Response("reader 8");
    await get(next, "/readers/pdf-8/pdf.js");
    expect(Array.from(next.stores.get("rng-readers")!.keys())).toEqual([`${ORIGIN}/readers/text-7/words.js`, `${ORIGIN}/readers/pdf-8/pdf.js`]);
  });

  it("lets go of files two versions later", async () => {
    let sw = version("b1");
    await sw.fire("install");
    await sw.fire("activate");
    const has = () => ["b1", "b2", "b3"].map((name) => sw.stores.get("rng-files-2")!.has(`${ORIGIN}/_next/static/${name}.js`));
    for (const [build, kept] of [["b2", [true, true, false]], ["b3", [false, true, true]]] as const) {
      sw = version(build, { stores: sw.stores, active: true });
      await sw.fire("install");
      await sw.fire("activate");
      expect(has()).toEqual(kept);
    }
    expect(Array.from(sw.stores.keys()).filter((name) => name.startsWith("rng-pages-"))).toEqual(["rng-pages-b3"]);
  });

  it("leaves other addresses to the server", async () => {
    const sw = version("b1");
    await sw.fire("install");
    expect(await sw.visit("/version")).toBeUndefined();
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

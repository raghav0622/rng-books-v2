import { beforeEach, describe, expect, it, vi } from "vitest";

const opened: string[] = [];
let stack: { path: string; state: any }[];
let at: number;

/** A window with a history: just enough of one to move back and forth in. */
function browser(start: string) {
  stack = [{ path: start, state: { __NA: true } }];
  at = 0;
  opened.length = 0;
  const target = new EventTarget() as any;
  const url = () => new URL(stack[at].path, "https://books.test");
  const location = {
    get pathname() { return url().pathname; },
    get search() { return url().search; },
    get href() { return url().href; },
    origin: "https://books.test",
    assign: (href: string) => opened.push(href),
  };
  const move = (state: any, path?: string) => ({ path: path ? new URL(path, url()).pathname + new URL(path, url()).search : stack[at].path, state });
  const history = {
    scrollRestoration: "auto",
    get state() { return stack[at].state; },
    pushState: (state: any, _: string, path?: string) => { stack = [...stack.slice(0, at + 1), move(state, path)]; at += 1; },
    replaceState: (state: any, _: string, path?: string) => { stack[at] = move(state, path); },
    go: (by: number) => { at += by; target.dispatchEvent(Object.assign(new Event("popstate"), { state: stack[at].state })); },
  };
  Object.assign(target, { location, history, scrollY: 0 });
  vi.stubGlobal("window", target);
  vi.stubGlobal("location", location);
  vi.stubGlobal("history", history);
  vi.stubGlobal("navigator", { onLine: true });
  return target;
}

let address: typeof import("@/core/navigation/address");
let fresh: typeof import("@/core/navigation/freshVersion");
let win: any;
beforeEach(async () => {
  vi.resetModules();
  win = browser("/company/y1");
  address = await import("@/core/navigation/address");
  fresh = await import("@/core/navigation/freshVersion");
});

describe("going to a page", () => {
  it("changes the address at once and tells who watches", () => {
    const seen: string[] = [];
    address.watchAddress(() => seen.push(address.currentAddress()));
    address.go("/company/y1/accounts?do=entry");
    expect(seen).toEqual(["/company/y1/accounts?do=entry"]);
    address.go("/company/y1/ledgers", { replace: true });
    expect(stack.map((entry) => entry.path)).toEqual(["/company/y1", "/company/y1/ledgers"]);
  });

  it("does not add the open page to the history again", () => {
    address.go("/company/y1");
    expect(stack).toHaveLength(1);
  });

  it("leaves other sites and files to the browser", () => {
    address.go("https://wa.me/?text=hi");
    address.go("/share");
    expect(opened).toEqual(["https://wa.me/?text=hi", "/share"]);
    expect(stack).toHaveLength(1);
  });

  it("loads the page whole when a new version waits, unless something is unsaved", () => {
    fresh.markStale();
    fresh.setBusyCheck(() => true);
    address.go("/company/y1/accounts");
    expect(opened).toEqual([]);
    fresh.setBusyCheck(() => false);
    address.go("/company/y1/ledgers");
    expect(opened).toEqual(["/company/y1/ledgers"]);
  });
});

describe("the arrow of a book's page", () => {
  it("leads to the page before, and to the list when the app was opened here", () => {
    address.watchAddress(() => undefined);
    address.goBack("/company/y1/accounts");
    expect(address.currentAddress()).toBe("/company/y1/accounts");
    address.go("/company/y1/account/b1");
    address.goBack("/company/y1/ledgers");
    expect(address.currentAddress()).toBe("/company/y1/accounts");
  });
});

describe("where the page was scrolled to", () => {
  it("a new page starts at the top, and back returns to the old place", () => {
    address.watchAddress(() => undefined);
    win.scrollY = 640;
    address.go("/company/y1/accounts");
    expect(address.scrollPlace()).toBe(0);
    win.scrollY = 90;
    win.history.go(-1);
    expect(address.currentAddress()).toBe("/company/y1");
    expect(address.scrollPlace()).toBe(640);
    win.scrollY = 640;
    win.history.go(1);
    expect(address.scrollPlace()).toBe(90);
  });
});

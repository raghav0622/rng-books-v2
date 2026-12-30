import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A device as the browser tells of it: which questions about it are answered with yes. */
function device({ mouse = false, kept }: { mouse?: boolean; kept?: string } = {}) {
  const store = new Map(kept === undefined ? [] : [["rng-books:mouse", kept]]);
  const page = new EventTarget();
  vi.stubGlobal("window", Object.assign(page, { matchMedia: (media: string) => ({ media, matches: mouse, addEventListener: vi.fn(), removeEventListener: vi.fn() }) }));
  vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) });
  const move = (pointerType: string) => page.dispatchEvent(Object.assign(new Event("pointermove"), { pointerType }));
  return { store, move };
}
const load = async () => (await import("@/core/keyboard/mouse")).mouse;

describe("whether there is a mouse", () => {
  beforeEach(() => void vi.resetModules());
  afterEach(() => void vi.unstubAllGlobals());

  it("believes a computer that says so", async () => {
    device({ mouse: true });
    expect((await load()).seen()).toBe(true);
  });

  it("believes the mouse that moves on a laptop that calls itself a tablet, and tells whoever asked", async () => {
    const { move, store } = device();
    const mouse = await load();
    const told = vi.fn();
    const stop = mouse.subscribe(told);
    expect(mouse.seen()).toBe(false);
    move("mouse");
    expect(mouse.seen()).toBe(true);
    expect(told).toHaveBeenCalledTimes(1);
    expect(store.get("rng-books:mouse")).toBe("1");
    stop();
  });

  it("still knows it the next time", async () => {
    device({ kept: "1" });
    expect((await load()).seen()).toBe(true);
  });

  it("does not take a finger or a pen for one", async () => {
    const { move, store } = device();
    const mouse = await load();
    const told = vi.fn();
    mouse.subscribe(told);
    move("touch");
    move("pen");
    expect(mouse.seen()).toBe(false);
    expect(told).not.toHaveBeenCalled();
    expect(store.size).toBe(0);
  });
});

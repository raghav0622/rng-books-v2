import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Runs the real YearProvider without a browser: a few lines of hooks in place
 * of React's, on a made-up server.
 */
const h = vi.hoisted(() => ({ slots: [] as any[], at: 0, effects: [] as (() => void)[], net: null as any }));

vi.mock("react", async (original) => {
  const react = (await original()) as any;
  const slot = (make: () => any) => {
    const i = h.at++;
    if (!(i in h.slots)) h.slots[i] = make();
    return h.slots[i];
  };
  const changed = (a?: any[], b?: any[]) => !a || !b || a.some((x, i) => !Object.is(x, b[i]));
  const hooks = {
    useState: (init: any) => {
      const s = slot(() => ({ value: typeof init === "function" ? init() : init }));
      return [s.value, (next: any) => (s.value = next)];
    },
    useMemo: (fn: any, deps: any[]) => {
      const s = slot(() => ({}));
      if (changed(s.deps, deps)) Object.assign(s, { deps, value: fn() });
      return s.value;
    },
    useCallback: (fn: any, deps: any[]) => hooks.useMemo(() => fn, deps),
    useSyncExternalStore: (_subscribe: any, read: any) => read(),
    useEffect: (fn: any, deps: any[]) => {
      const s = slot(() => ({}));
      if (changed(s.deps, deps)) {
        s.deps = deps;
        h.effects.push(fn);
      }
    },
  } as any;
  return { ...react, ...hooks, default: { ...react.default, ...hooks } };
});
vi.mock("@/core/firebase", () => ({ useFirestore: () => h.net }));
vi.mock("@/core/auth/signIn", () => ({ useSignIn: () => ({ confirmed: true }) }));
vi.mock("@/core/auth/_context", () => ({ useCurrentUserStrict: () => ({ id: "u1" }) }));
vi.mock("firebase/firestore", async (original) => ({ ...((await original()) as object), ...(await import("./helpers/fakeFirestore")).firestore }));
vi.mock("@/core/device/deviceDb", async () => ({ deviceDb: new (await import("./helpers/memoryDevice")).MemoryDevice() }));

import { YearProvider } from "@/core/year/context";
import { storedOps } from "@/core/year/docs";
import { YearDraft } from "@/core/year/draft";
import { SAVE_FAILED } from "@/core/year/saveFailed";
import { forgetDevice, openYear } from "@/core/year/sessions";
import { FakeDevice, FakeServer } from "./helpers/fakeFirestore";
import { BALANCE_SHEET_GROUP_ID, emptyYearData } from "./helpers/yearFixture";

// One window for the whole file: the open years listen to it once.
const target = Object.assign(new EventTarget(), { hidden: false });
let server: FakeServer;
let failed: string[] = [];
target.addEventListener(SAVE_FAILED, (event) => failed.push((event as CustomEvent).detail));
const render = () => {
  h.at = 0;
  const value = (YearProvider({ fyId: "fy-test", children: null }) as any).props.value;
  h.effects.splice(0).forEach((run) => run());
  return value;
};
const names = () => render().fy.accounts.map((a: any) => a.name);
const add = (name: string) =>
  render().mutate((draft: any) => void draft.createAccount({ name, group: BALANCE_SHEET_GROUP_ID }));
const onServer = () => server.under("fy/fy-test/accounts").map((path) => server.docs.get(path)!.data.name);

beforeEach(async () => {
  vi.stubGlobal("window", target);
  vi.stubGlobal("document", target);
  vi.stubGlobal("navigator", { onLine: true });
  await forgetDevice();
  server = new FakeServer();
  Object.assign(h, { slots: [], at: 0, effects: [], net: new FakeDevice(server) });
  failed = [];
  const draft = new YearDraft(emptyYearData(), h.net);
  Object.keys(draft.data.groups).forEach((id) => draft.dirty.groups.add(id));
  draft.sign("first");
  storedOps(draft.operations()).forEach(({ at, data }) => server.put(["fy/fy-test", at].filter(Boolean).join("/"), data!));
  server.put("company/co1", { id: "co1", name: "Test Co", panCard: "", userId: "u1", fy: [] });
  await vi.waitFor(() => expect(render().status).toBe("ready"));
});

describe("a change shows before the server answers", () => {
  it("is on screen while sending, and stays once sent", async () => {
    const answer = h.net.hold();
    await add("Cash");
    expect(names()).toEqual(["Cash"]);
    expect(onServer()).toEqual([]);
    answer();
    expect(await render().whenSent()).toBe(true);
    expect(onServer()).toEqual(["Cash"]);
    expect(names()).toEqual(["Cash"]);
    expect(failed).toEqual([]);
  });

  it("is taken back with a note when the server refuses", async () => {
    server.refuse = () => "permission-denied";
    await add("Cash");
    expect(await render().whenSaved()).toBe(false);
    expect(names()).toEqual([]);
    expect(render().fy.accountsIds).toEqual([]);
    expect(failed).toHaveLength(1);
  });

  it("goes in beside the other window's when that saved first, and writes over nothing", async () => {
    const other = openYear("u1-other", "fy-test", new FakeDevice(server) as never);
    // The same person's other device: only the name of its session differs here.
    Object.assign(other, { userId: "u1" });
    other.connect();
    await vi.waitFor(() => expect(other.getState().status).toBe("ready"));
    const answer = h.net.hold();
    await add("Cash");
    await other.mutate((draft) => void draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID }));
    await other.whenSent();
    answer();
    expect(await render().whenSent()).toBe(true);
    expect(onServer().sort()).toEqual(["Bank", "Cash"]);
    await vi.waitFor(() => expect(names().sort()).toEqual(["Bank", "Cash"]));
  });

  it("does not hang when the connection drops while sending", async () => {
    h.net.hold();
    await add("Cash");
    window.dispatchEvent(new Event("offline"));
    expect(await render().whenSaved()).toBe(true);
    expect(names()).toEqual(["Cash"]);
  });
});

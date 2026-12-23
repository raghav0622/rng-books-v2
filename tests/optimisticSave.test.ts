import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeBuiltinGroups, BALANCE_SHEET_GROUP_ID } from "@/core/group/_schema";

/**
 * Runs the real YearProvider without a browser: a few lines of hooks in place
 * of React's, and a server that answers when the test says so.
 */
const h = vi.hoisted(() => ({
  slots: [] as any[],
  at: 0,
  effects: [] as (() => void)[],
  listeners: {} as Record<string, (snap: any) => void>,
  remoteRevision: 1,
  answers: [] as { ok: () => void; no: (error: Error) => void }[],
}));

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
    useRef: (init: any) => slot(() => ({ current: init })),
    useMemo: (fn: any, deps: any[]) => {
      const s = slot(() => ({}));
      if (changed(s.deps, deps)) Object.assign(s, { deps, value: fn() });
      return s.value;
    },
    useCallback: (fn: any, deps: any[]) => hooks.useMemo(() => fn, deps),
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
vi.mock("reactfire", () => ({ useFirestore: () => "db" }));
vi.mock("@/core/auth", () => ({ useCurrentUserStrict: () => ({ id: "u1" }) }));
vi.mock("firebase/firestore", async (original) => ({
  ...((await original()) as object),
  doc: (_db: unknown, ...path: string[]) => path.join("/"),
  collection: (_db: unknown, ...path: string[]) => path.join("/"),
  query: (path: string) => path,
  where: () => undefined,
  getDoc: async () => ({ exists: () => true, data: () => ({ id: "co1", name: "Test", panCard: "", userId: "u1", fy: [] }) }),
  onSnapshot: (path: string, fn: any) => {
    h.listeners[path] = fn;
    return () => undefined;
  },
}));
vi.mock("@/core/year/io", async (original) => ({
  ...((await original()) as object),
  yearCollection: (_db: unknown, _fy: string, name: string) => name,
  queueOps: () => new Promise<void>((ok, no) => h.answers.push({ ok, no })),
}));
vi.mock("@/core/year/migrate", async (original) => ({
  ...((await original()) as object),
  readSplitHeader: async () => ({
    id: "fy1", companyId: "co1", userId: "u1", name: "2024-25", fyStart: new Date(2024, 3, 1), fyEnd: new Date(2025, 2, 31),
    capitalBackForward: 0, capitalCarryFoward: 0, accountsIds: [], ledgersIds: [], groupIds: [], transactionIds: [], storage: "split",
    revision: h.remoteRevision,
  }),
}));

import { YearProvider } from "@/core/year/context";
import { SAVE_FAILED } from "@/core/year/saveQueue";

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));
const render = () => {
  h.at = 0;
  const value = (YearProvider({ fyId: "fy1", children: null }) as any).props.value;
  h.effects.splice(0).forEach((run) => run());
  return value;
};
const names = () => render().fy.accounts.map((a: any) => a.name);
const add = (name: string) =>
  render().mutate((draft: any) => void draft.createAccount({ name, group: BALANCE_SHEET_GROUP_ID }));

let failed: string[];
beforeEach(async () => {
  Object.assign(h, { slots: [], at: 0, effects: [], listeners: {}, remoteRevision: 1, answers: [] });
  failed = [];
  const target = new EventTarget();
  target.addEventListener(SAVE_FAILED, (event) => failed.push((event as CustomEvent).detail));
  vi.stubGlobal("window", target);
  vi.stubGlobal("navigator", { onLine: true });
  render();
  const docs = (rows: any[]) => ({ docs: rows.map((row) => ({ id: row.id, data: () => row })) });
  h.listeners.accounts(docs([]));
  h.listeners.ledgers(docs([]));
  h.listeners.groups(docs(makeBuiltinGroups()));
  await settle();
  expect(render().status).toBe("ready");
});

describe("a change shows before the server answers", () => {
  it("is on screen while sending, and stays once sent", async () => {
    await add("Cash");
    expect(names()).toEqual(["Cash"]);
    await settle();
    expect(h.answers).toHaveLength(1);
    h.answers[0].ok();
    expect(await render().whenSaved()).toBe(true);
    expect(names()).toEqual(["Cash"]);
    expect(failed).toEqual([]);
  });

  it("is taken back with a note when the server refuses", async () => {
    await add("Cash");
    await settle();
    h.answers[0].no(new Error("permission-denied"));
    expect(await render().whenSaved()).toBe(false);
    expect(names()).toEqual([]);
    expect(render().fy.accountsIds).toEqual([]);
    expect(failed).toHaveLength(1);
  });

  it("is taken back and nothing is sent when another window saved first", async () => {
    h.remoteRevision = 7;
    await add("Cash");
    expect(await render().whenSaved()).toBe(false);
    expect(h.answers).toHaveLength(0);
    expect(names()).toEqual([]);
  });

  it("does not hang when the connection drops while sending", async () => {
    await add("Cash");
    await settle();
    window.dispatchEvent(new Event("offline"));
    expect(await render().whenSaved()).toBe(true);
    expect(names()).toEqual(["Cash"]);
  });
});

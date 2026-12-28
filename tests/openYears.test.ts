import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("firebase/firestore", async (original) => ({ ...((await original()) as object), ...(await import("./helpers/fakeFirestore")).firestore }));
vi.mock("@/core/device/deviceDb", async () => ({ deviceDb: new (await import("./helpers/memoryDevice")).MemoryDevice() }));

import { cleanEmpty, toFirestorePayload } from "@/schema-utils";
import { deviceDb } from "@/core/device/deviceDb";
import { storedOps } from "@/core/year/docs";
import { YearDraft } from "@/core/year/draft";
import { syncFullYear } from "@/core/year/io";
import { ensureSplitYear } from "@/core/year/migrate";
import { YearSession } from "@/core/year/session";
import { allSent, countAside, countUnsent, forgetDevice, forgetYear, needAllSent, openYear, sendLeft } from "@/core/year/sessions";
import { FakeDevice, FakeServer } from "./helpers/fakeFirestore";
import type { MemoryDevice } from "./helpers/memoryDevice";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, emptyYearData } from "./helpers/yearFixture";

const store = deviceDb as unknown as MemoryDevice;
// One window for the whole file: the open years listen to it once.
const target = Object.assign(new EventTarget(), { hidden: false });
let server: FakeServer;
let net: FakeDevice;
const settle = (ms = 25) => new Promise((resolve) => setTimeout(resolve, ms));
const open = async (yearId: string) => {
  const year = openYear("u1", yearId, net as never);
  year.connect();
  await vi.waitFor(() => expect(year.getState().status).toBe("ready"));
  return year;
};
const ledger = (name: string) => (draft: YearDraft) => void draft.createLedger({ name, group: CAPITAL_ACCOUNT_GROUP_ID });
const ledgersOnServer = (yearId: string) => server.under(`fy/${yearId}/ledgers`).map((path) => server.docs.get(path)!.data.name);
const online = (value: boolean) => {
  net.online = value;
  vi.stubGlobal("navigator", { onLine: value });
};

beforeEach(async () => {
  vi.stubGlobal("window", target);
  vi.stubGlobal("document", target);
  server = new FakeServer();
  net = new FakeDevice(server);
  online(true);
  await forgetDevice();
  ["y1", "y2", "y3"].forEach((yearId) => {
    const data = emptyYearData();
    data.header = { ...data.header, id: yearId };
    const draft = new YearDraft(data, net as never);
    draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
    Object.keys(draft.data.groups).forEach((id) => draft.dirty.groups.add(id));
    draft.sign("first" + yearId);
    storedOps(draft.operations()).forEach(({ at, data: doc }) => server.put(["fy/" + yearId, at].filter(Boolean).join("/"), doc!));
  });
  server.put("company/co1", { id: "co1", name: "Test Co", panCard: "", userId: "u1", fy: [] });
});

describe("years that were opened", () => {
  it("a year that is left goes on sending, however many are opened after it", async () => {
    const first = await open("y1");
    const free = net.hold();
    await first.mutate(ledger("Petrol"));
    expect(countUnsent()).toBe(1);
    net.held = null;
    server.refuse = (path) => (path.startsWith("fy/y1") ? "unavailable" : null);
    free();
    await open("y2");
    await open("y3");
    expect(countUnsent()).toBe(1);
    server.refuse = () => null;
    expect(await allSent("u1", net as never)).toBe(true);
    expect(ledgersOnServer("y1")).toEqual(["Petrol"]);
  });

  it("is the same one when it is opened again, and the oldest is let go", async () => {
    const first = await open("y1");
    expect(openYear("u1", "y1", net as never)).toBe(first);
    await open("y2");
    await open("y3");
    expect(openYear("u1", "y1", net as never)).not.toBe(first);
  });

  it("what an earlier visit left in a year that is not open is sent too", async () => {
    const first = await open("y1");
    await first.ensureVouchers();
    online(false);
    await first.mutate(ledger("Petrol"));
    first.close();
    online(true);
    // The app is started anew.
    const kept = new Map(store.kept);
    await forgetDevice();
    store.kept = kept;
    await sendLeft("u1", net as never);
    await vi.waitFor(() => expect(ledgersOnServer("y1")).toEqual(["Petrol"]));
  });

  /** The app is started anew, with what the last visit left on this device. */
  const startAnew = async () => {
    const kept = new Map(store.kept);
    await forgetDevice();
    store.kept = kept;
  };

  it("what is only on this device is known before anyone logs out, also right after the start", async () => {
    const first = await open("y1");
    await first.ensureVouchers();
    online(false);
    await first.mutate(ledger("Petrol"));
    await startAnew();
    expect(await allSent("u1", net as never)).toBe(false);
  });

  it("so is what another window of this browser has not sent", async () => {
    const first = await open("y1");
    await first.ensureVouchers();
    first.flush();
    await settle();
    const other = new YearSession({ userId: "u1", yearId: "y1", db: new FakeDevice(server) as never, device: store });
    await other.start();
    online(false);
    await other.mutate(ledger("Petrol"));
    expect(await allSent("u1", net as never)).toBe(false);
    other.close();
  });

  it("changes left in more years than are kept open are all sent", async () => {
    for (const yearId of ["y1", "y2", "y3"]) {
      const year = await open(yearId);
      await year.ensureVouchers();
      online(false);
      await year.mutate(ledger("Petrol"));
      online(true);
      year.close();
    }
    await startAnew();
    expect(await allSent("u1", net as never)).toBe(true);
    expect(["y1", "y2", "y3"].map(ledgersOnServer)).toEqual([["Petrol"], ["Petrol"], ["Petrol"]]);
  });

  it("a window that is closed hands its changes to another one", async () => {
    const line = new BroadcastChannel("rng-books");
    const said: unknown[] = [];
    line.onmessage = ({ data }) => said.push(data);
    const first = await open("y1");
    await first.ensureVouchers();
    window.dispatchEvent(new Event("pagehide"));
    await settle();
    expect(said).toEqual([]);

    // Another window of this browser: its change is on the device, but not sent when it goes.
    const other = new YearSession({ userId: "u1", yearId: "y1", db: new FakeDevice(server) as never, device: store });
    await other.start();
    online(false);
    await other.mutate(ledger("Petrol"));
    other.close();
    online(true);
    line.postMessage("left");
    await vi.waitFor(() => expect(ledgersOnServer("y1")).toEqual(["Petrol"]));

    online(false);
    await first.mutate(ledger("Rent"));
    window.dispatchEvent(new Event("pagehide"));
    await vi.waitFor(() => expect(said).toEqual(["left"]));
    line.close();
  });

  it("tells when a change is only on this device", async () => {
    const first = await open("y1");
    online(false);
    await first.mutate(ledger("Petrol"));
    expect(await allSent("u1", net as never)).toBe(false);
    await expect(needAllSent("u1", net as never)).rejects.toThrow(/only on this device/);
  });

  it("counts the entries kept aside in all years, so that logging out can ask about them", async () => {
    ["aside/u1/y1/v1", "aside/u1/y2/v2", "aside/u2/y1/v3"].forEach((name) => store.kept.set(name, {}));
    expect(await countAside("u1")).toBe(2);
  });

  it("a deleted year and a signed-out person leave nothing here", async () => {
    await open("y1");
    await open("y2");
    await vi.waitFor(() => expect(Array.from(store.kept.keys()).filter((name) => name.startsWith("year/"))).toHaveLength(2), { timeout: 3000 });
    await forgetYear("u1", "y1");
    expect(Array.from(store.kept.keys()).filter((name) => name.includes("y1"))).toEqual([]);
    await forgetDevice();
    expect(store.kept.size).toBe(0);
    expect(countUnsent()).toBe(0);
  });
});

describe("a whole year written at once", () => {
  const other = (id: string, more = 0) => {
    const draft = new YearDraft({ ...emptyYearData(), header: { ...emptyYearData().header, id } }, net as never);
    const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID });
    const food = draft.createLedger({ name: "Food", group: CAPITAL_ACCOUNT_GROUP_ID });
    const rest = Array.from({ length: more }, (_, i) => draft.createLedger({ name: "Head " + i, group: CAPITAL_ACCOUNT_GROUP_ID }));
    const voucher = draft.createSimpleVoucher({
      amount: 5, date: new Date(2024, 4, 1), type: "DR", primaryBook: bank.id, primaryBookType: "account-book", secondaryBook: food.id, secondaryBookType: "ledger-book",
    } as never);
    return { ...draft.data.header, groups: Object.values(draft.data.groups), accounts: [draft.accountView(bank.id)!], ledgers: [draft.ledgerView(food.id)!, ...rest], transactions: [voucher] };
  };

  it("comes to a device that has the older one as a whole", async () => {
    const year = await open("y1");
    await year.ensureVouchers();
    const seen = new Set<string>();
    year.subscribe(() => seen.add(year.fy()!.accounts.map((account) => account.name).join() + year.fy()!.ledgers.length));
    // Far more than one write can hold.
    await syncFullYear(new FakeDevice(server) as never, other("y1", 300) as never);
    await vi.waitFor(() => expect(year.fy()!.ledgers).toHaveLength(301));
    await settle();
    expect(year.fy()!.ledgers.find((row) => row.name === "Food")!.transactions.map((row) => row.amount)).toEqual([5]);
    // Never a part of it, and never the two mixed.
    expect(Array.from(seen).filter((state) => state !== "Cash0")).toEqual(["Bank301"]);
  });

  it("from the time before books had their own documents is split, or left as it was when cut off", async () => {
    const { storage: _storage, ...old } = other("y9");
    server.put("fy/y9", toFirestorePayload(cleanEmpty(old)));
    const put = server.put.bind(server);
    let left = 1;
    server.put = (path, data, merge) => {
      if (left-- <= 0) throw new Error("cut off");
      put(path, data, merge);
    };
    await ensureSplitYear(net as never, "y9", "u1").catch(() => undefined);
    expect(server.docs.get("fy/y9")!.data.storage).toBeUndefined();
    server.put = put;
    expect(await ensureSplitYear(net as never, "y9", "u1")).toBe(true);
    expect(server.docs.get("fy/y9")!.data.storage).toBe("split");
    const year = await open("y9");
    expect(year.fy()!.accounts.map((account) => account.name)).toEqual(["Bank"]);
  });
});

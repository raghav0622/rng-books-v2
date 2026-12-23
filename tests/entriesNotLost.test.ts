import { beforeEach, describe, expect, it, vi } from "vitest";

/** A Firestore with a server and a device copy, each path to its document. */
const h = vi.hoisted(() => ({ server: {} as Record<string, any>, device: {} as Record<string, any>, online: true, reads: 0 }));
vi.mock("firebase/firestore", async (original) => {
  const snap = (path: string, from: Record<string, any>, fromCache: boolean) => ({
    id: path.split("/").pop(), exists: () => path in from, data: () => from[path], metadata: { fromCache },
  });
  return {
    ...((await original()) as object),
    collection: (_db: unknown, ...path: string[]) => path.join("/"),
    doc: (first: unknown, ...path: string[]) => (typeof first === "string" ? [first, ...path] : path).join("/"),
    query: (path: string) => path,
    where: () => undefined,
    getDocs: async (path: string) => {
      const from = h.online ? h.server : h.device;
      const docs = Object.keys(from).filter((key) => key.startsWith(path + "/")).map((key) => snap(key, from, !h.online));
      if (h.online) { h.reads += docs.length; docs.forEach((d) => (h.device[path + "/" + d.id] = d.data())); }
      return { docs, metadata: { fromCache: !h.online } };
    },
    getDoc: async (path: string) => {
      if (h.online) { h.reads += 1; if (path in h.server) h.device[path] = h.server[path]; return snap(path, h.server, false); }
      if (!(path in h.device)) throw new Error("client is offline");
      return snap(path, h.device, true);
    },
    getDocFromCache: async (path: string) => {
      if (!(path in h.device)) throw new Error("not cached");
      return snap(path, h.device, true);
    },
  };
});

import { entriesToBringBack } from "@/core/backup/recover";
import { assertLockedForNext, withYearLock } from "@/core/fy/yearLock";
import { mergeLoaded } from "@/core/year/mergeLoaded";
import { assembleYear } from "@/core/year/watch";
import { YearDraft, cloneYearData } from "@/core/year/draft";
import { BALANCE_SHEET_GROUP_ID, fakeDb, makeDraft } from "./helpers/yearFixture";

const post = (draft: YearDraft, from: { id: string }, to: { id: string }, amount: number) =>
  draft.createSimpleVoucher({
    amount, date: new Date(2024, 4, 1), type: "CR",
    primaryBook: from.id, primaryBookType: "account-book", secondaryBook: to.id, secondaryBookType: "account-book",
  } as never);
const send = (draft: YearDraft) =>
  draft.operations().forEach((op: any) => {
    if (op.kind === "delete") return void delete h.server[op.ref];
    h.server[op.ref] = op.kind === "merge" ? { ...h.server[op.ref], ...op.data } : op.data;
  });
const start = () => {
  const draft = makeDraft();
  const a = draft.createAccount({ name: "A", group: BALANCE_SHEET_GROUP_ID });
  const b = draft.createAccount({ name: "B", group: BALANCE_SHEET_GROUP_ID });
  post(draft, a, b, 100);
  send(draft);
  return { draft, a, b };
};
const copy = (draft: YearDraft) => new YearDraft(cloneYearData(draft.data), fakeDb);
const unread = (draft: YearDraft) => {
  const next = copy(draft);
  next.data.entries = {};
  next.data.entriesLoaded = {};
  return next;
};
const rowsOnServer = (id: string) => h.server["fy/fy-test/entries/" + id].transactions.map((row: any) => row.amount);

beforeEach(() => Object.assign(h, { server: {}, device: {}, online: true, reads: 0 }));

describe("entries are never written over", () => {
  it("when the connection is too weak to read them", async () => {
    const { draft, a, b } = start();
    const next = unread(draft);
    h.online = false;
    await next.ensureAllEntries().catch(() => undefined);
    try { post(next, a, b, 5); send(next); } catch { /* refused: nothing is written */ }
    expect(rowsOnServer(a.id)).toContain(100);
  });

  it("when another window has added one since", async () => {
    const { draft, a, b } = start();
    const one = copy(draft);
    const two = copy(draft);
    post(one, a, b, 7);
    send(one);
    // The listeners bring the header and the books to window two, not the lines.
    two.data.header = one.data.header;
    two.data.accounts = cloneYearData(one.data).accounts;
    await two.ensureEntries([a.id, b.id]);
    post(two, a, b, 9);
    send(two);
    expect(rowsOnServer(a.id)).toEqual([100, 7, 9]);
    expect(rowsOnServer(b.id)).toEqual([100, 7, 9]);
  });
});

/** What a page opened now would have: header and books from the server, no lines. */
const opened = (draft: YearDraft) => {
  const next = unread(draft);
  next.data.entriesStamp = {};
  next.data.vouchers = {};
  next.data.vouchersLoaded = false;
  next.data.transactionsLoaded = false;
  return next;
};

describe("reads", () => {
  it("entries unchanged since are read from the device, at no cost", async () => {
    const { draft, a, b } = start();
    await opened(draft).ensureTransactions();
    h.reads = 0;
    const again = opened(draft);
    await again.ensureTransactions();
    expect(h.reads).toBe(0);
    expect(assembleYear(again.data).transactions.map((row) => row.amount)).toEqual([100]);
    // One more entry elsewhere: only its two books are read again.
    const other = copy(draft);
    const c = other.createAccount({ name: "C", group: BALANCE_SHEET_GROUP_ID });
    post(other, a, c, 3);
    send(other);
    const third = opened(other);
    await third.ensureTransactions();
    expect(h.reads).toBe(2);
    expect(third.data.entries[b.id]).toHaveLength(1);
    expect(third.data.entries[a.id]).toHaveLength(2);
  });

  it("a change by an older version of the app is noticed", async () => {
    const { draft, a } = start();
    await opened(draft).ensureTransactions();
    // The old app writes the book's list empty and the lines without a stamp.
    const lines = "fy/fy-test/entries/" + a.id;
    h.server[lines] = { userId: "u1", transactions: [] };
    draft.data.accounts[a.id] = { ...draft.data.accounts[a.id], entriesStamp: undefined };
    const next = opened(draft);
    await next.ensureEntries([a.id]);
    expect(next.data.entries[a.id]).toEqual([]);
  });

  it("lines another window changed replace those on the screen", () => {
    const { draft, a, b } = start();
    const screen = copy(draft);
    post(draft, a, b, 7);
    draft.operations();
    screen.data.accounts = cloneYearData(draft.data).accounts;
    expect(screen.entriesFresh(a.id)).toBe(false);
    const merged = mergeLoaded(screen.data, draft.data);
    expect(merged.entries[a.id]).toHaveLength(2);
  });
});

describe("bringing entries back", () => {
  it("finds an entry wiped from its books and puts it back", async () => {
    const { draft, a, b } = start();
    [a.id, b.id].forEach((id) => (draft.data.entries[id] = []));
    draft.data.vouchersLoaded = true;
    const lost = draft.lostEntries();
    expect(lost.map((row) => row.amount)).toEqual([100]);
    draft.data.accounts[a.id] = { ...draft.data.accounts[a.id], balance: 0, transactionCount: 0 };
    draft.data.accounts[b.id] = { ...draft.data.accounts[b.id], balance: 0, transactionCount: 0 };
    expect(draft.putBack(lost)).toBe(1);
    expect(draft.accountView(a.id)!.balance).toBe(100);
    expect(draft.accountView(b.id)!.balance).toBe(-100);
    expect(draft.lostEntries()).toEqual([]);
    expect(draft.putBack(lost)).toBe(0);
  });

  it("keeps a deleted entry to put back later", () => {
    const { draft, a } = start();
    const [voucher] = Object.values(draft.data.vouchers);
    draft.takeVoucher(voucher);
    expect(draft.data.header.deletedEntries?.map((item) => item.voucher.amount)).toEqual([100]);
    const year = assembleYear(draft.data);
    const { entries } = entriesToBringBack(year, draft.data.header.deletedEntries!.map((item) => item.voucher));
    draft.putBack(entries);
    expect(draft.accountView(a.id)!.transactions).toHaveLength(1);
    expect(draft.data.header.deletedEntries).toEqual([]);
    expect(entriesToBringBack(assembleYear(draft.data), entries).entries).toEqual([]);
  });

  it("counts entries whose book is gone, and never doubles an opening", () => {
    const { draft, b } = start();
    const old = Object.values(draft.data.vouchers);
    draft.deleteAccount(b.id);
    draft.data.entries = {};
    expect(entriesToBringBack(assembleYear(draft.data), old)).toEqual({ entries: [], noBook: 1 });
    const year = { id: "y", name: "y", ledgers: [], accounts: [{ id: "x", transactions: [{ id: "new", transacionCategory: "open" }] }] };
    const opening = { id: "old", transacionCategory: "open", primaryBook: "x", primaryBookType: "account-book", date: new Date() };
    expect(entriesToBringBack(year, [opening as never]).entries).toEqual([]);
  });
});

describe("year lock", () => {
  const years = [
    { id: "a", name: "2024-25", fyEnd: new Date(2025, 2, 31), locked: true },
    { id: "b", name: "2025-26", fyEnd: new Date(2026, 2, 31), locked: true },
  ];
  it("only the latest year can be unlocked", () => {
    expect(withYearLock(years, "b", false)[1].locked).toBe(false);
    expect(() => withYearLock(years, "a", false)).toThrow(/stays locked/);
  });
  it("the next year needs this one locked", () => {
    expect(() => assertLockedForNext({ name: "2025-26", locked: false })).toThrow(/Lock FY 2025-26 first/);
    expect(() => assertLockedForNext({ name: "2025-26", locked: true })).not.toThrow();
  });
});

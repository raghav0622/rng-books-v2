import { describe, expect, it, vi } from "vitest";
vi.mock("firebase/firestore", async (original) => ({ ...((await original()) as object), ...(await import("./helpers/fakeFirestore")).firestore }));

import { draftOf, storedOps, withDocs, withFreshRows } from "@/core/year/docs";
import { YearDraft } from "@/core/year/draft";
import { assembleYear } from "@/core/year/watch";
import type { YearData } from "@/core/year/types";
import { FakeDevice, FakeServer } from "./helpers/fakeFirestore";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, emptyYearData } from "./helpers/yearFixture";

const db = new FakeDevice(new FakeServer()) as never;
const empty = () => emptyYearData({ checkNotes: [], deletedEntries: [] });
const day = (n: number) => new Date(2024, 4, n);

function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !(value instanceof Date) && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}

/** Every kind of change the app makes, one after another. */
function changes(): ((draft: YearDraft) => void)[] {
  const ids: Record<string, string> = {};
  const post = (draft: YearDraft, from: string, to: string, amount: number, on: number, type = "DR") =>
    draft.createSimpleVoucher({
      amount, date: day(on), type, particular: "n" + amount,
      primaryBook: ids[from], primaryBookType: "account-book",
      secondaryBook: ids[to], secondaryBookType: to === "bank" ? "account-book" : "ledger-book",
    } as never);
  const row = (draft: YearDraft, book: string, amount: number) => draft.data.entries[ids[book]].find((entry) => entry.amount === amount)!;
  return [
    (d) => void (ids.home = d.createGroup({ name: "Home", type: "Ledger", group: CAPITAL_ACCOUNT_GROUP_ID, summarize: true } as never).id),
    (d) => {
      ids.cash = d.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID, openingBalance: 500 } as never).id;
      ids.bank = d.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID }).id;
      ids.food = d.createLedger({ name: "Food", group: ids.home }).id;
      ids.milk = d.createLedger({ name: "Milk", group: ids.home }).id;
      ids.shop = d.createLedger({ name: "Shop", group: CAPITAL_ACCOUNT_GROUP_ID }).id;
    },
    (d) => void post(d, "cash", "food", 100, 3),
    (d) => void post(d, "cash", "bank", 40, 1),
    (d) => void [post(d, "bank", "milk", 7, 2), post(d, "bank", "milk", 8, 2), post(d, "cash", "shop", 9, 4)],
    (d) => d.updateVoucher(row(d, "cash", 100).id, (v) => ({ ...v, reference: "r" })),
    (d) => d.updateSimpleVoucher(d.getVoucher(row(d, "cash", 100).id) as never, { amount: 130, date: day(9), type: "DR", particular: "x", reference: "u1", secondaryBook: ids.milk, secondaryBookType: "ledger-book" } as never),
    (d) => d.setVoucherBills(row(d, "bank", 7).id, [{ path: "p", name: "n", size: 1, contentType: "image/png" }]),
    (d) => d.moveEntry(ids.bank, "account-book", row(d, "bank", 8), -1),
    (d) => {
      const taken = d.takeVoucher(row(d, "bank", 8));
      d.restoreVoucher(taken);
    },
    (d) => void d.takeVoucher(row(d, "bank", 8)),
    (d) => void d.putBack(d.data.header.deletedEntries!.map((item) => item.voucher)),
    (d) => d.updateAccount(ids.bank, () => ({ name: "Bank of Test" })),
    (d) => d.updateGroup(ids.home, () => ({ name: "House" })),
    (d) => d.mergeLedgers(ids.food, ids.milk),
    (d) => d.convertLedgerToAccount(ids.shop, BALANCE_SHEET_GROUP_ID),
    (d) => d.upsertCapitalOpen(900, day(1)),
    (d) => d.setCheckNotes([{ id: "c|1", sign: "", fine: true, at: 5 }]),
    (d) => d.deleteGroup(ids.home),
    (d) => d.deleteAccount(ids.bank),
  ];
}

describe("a change is made on a light copy of the year", () => {
  it("no kind of change touches the year it began from", () => {
    let data: YearData = freeze(empty());
    changes().forEach((change, i) => {
      const draft = new YearDraft(draftOf(data), db);
      expect(() => change(draft), "change " + i).not.toThrow();
      expect(draft.isDirty(), "change " + i).toBe(true);
      draft.sign("s" + i);
      draft.operations();
      data = freeze(draft.data);
    });
    expect(Object.values(data.accounts).map((account) => account.name).sort()).toEqual(["Cash", "Shop"]);
  });
});

describe("what is written gives the same year again", () => {
  it("after every kind of change", () => {
    let data = empty();
    changes().forEach((change, i) => {
      const draft = new YearDraft(draftOf(data), db);
      change(draft);
      draft.sign("s" + i);
      const ops = structuredClone(storedOps(draft.operations()));
      const again = withDocs(data, ops);
      // The edit history is kept on the entry's own document, not on the lines of the books.
      const plain = (year: YearData) => JSON.parse(JSON.stringify(assembleYear(year), (key, value) => (key === "history" ? undefined : value)));
      expect(plain(again), "change " + i).toEqual(plain(draft.data));
      const stamps = (year: YearData) => Object.keys(year.entriesLoaded).sort().map((id) => [id, year.entriesStamp?.[id]]);
      expect(stamps(again), "change " + i).toEqual(stamps(draft.data));
      data = again;
    });
  });
});

describe("rows already read stay with the books they belong to", () => {
  it("keeps rows of an unchanged book, and drops those of a changed one", () => {
    const draft = new YearDraft(draftOf(empty()), db);
    changes().slice(0, 5).forEach((change) => change(draft));
    draft.operations();
    const [cash, bank] = draft.data.header.accountsIds;
    const news = draftOf({ ...draft.data, entries: {}, entriesLoaded: {}, entriesStamp: {} });
    news.accounts[bank] = { ...news.accounts[bank], entriesStamp: "newer" };
    const kept = withFreshRows(news, draft.data);
    expect(kept.entriesLoaded[cash]).toBe(true);
    expect(kept.entries[cash]).toBe(draft.data.entries[cash]);
    expect(kept.entriesLoaded[bank]).toBeUndefined();
  });

  it("a book without a stamp counts by its number of entries and balance", () => {
    const draft = new YearDraft(draftOf(empty()), db);
    changes().slice(0, 3).forEach((change) => change(draft));
    const [cash] = draft.data.header.accountsIds;
    const bare = (count: number) => {
      const next = draftOf({ ...draft.data, entries: {}, entriesLoaded: {}, entriesStamp: {} });
      next.accounts[cash] = { ...next.accounts[cash], transactionCount: count };
      return withFreshRows(next, draft.data).entriesLoaded[cash];
    };
    const count = draft.data.accounts[cash].transactionCount!;
    expect(bare(count)).toBe(true);
    expect(bare(count + 1)).toBeUndefined();
  });
});

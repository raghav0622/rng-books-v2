import { describe, expect, it } from "vitest";
import { mergeLoaded } from "@/core/year/mergeLoaded";
import { SaveQueue } from "@/core/year/saveQueue";
import { cloneYearData } from "@/core/year/draft";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

const gate = () => {
  let open!: () => void;
  let fail!: (error: Error) => void;
  const wait = new Promise<void>((resolve, reject) => {
    open = resolve;
    fail = reject;
  });
  return { wait, open, fail };
};

describe("saving behind the screen", () => {
  it("settles once shown, and starts the next change only after the first is sent", async () => {
    const queue = new SaveQueue(() => undefined);
    const sent = gate();
    const log: string[] = [];
    await queue.add(async (shown) => {
      log.push("first shown");
      shown();
      await sent.wait;
      log.push("first sent");
    });
    const second = queue.add(async (shown) => {
      log.push("second shown");
      shown();
    });
    await Promise.resolve();
    expect(log).toEqual(["first shown"]);
    expect(queue.pending).toBe(2);
    sent.open();
    await second;
    expect(log).toEqual(["first shown", "first sent", "second shown"]);
    expect(await queue.whenSaved()).toBe(true);
    expect(queue.pending).toBe(0);
  });

  it("tells the form before it is shown, and the note after", async () => {
    const failed: string[] = [];
    const queue = new SaveQueue((error) => failed.push((error as Error).message));
    await expect(queue.add(async () => { throw new Error("not allowed"); })).rejects.toThrow("not allowed");
    expect(failed).toEqual([]);
    await queue.add(async (shown) => {
      shown();
      throw new Error("server said no");
    });
    expect(await queue.whenSaved()).toBe(false);
    expect(failed).toEqual(["server said no"]);
    // One failure does not stop later changes.
    await queue.add(async (shown) => shown());
    expect(await queue.whenSaved()).toBe(true);
  });
});

describe("entries read while a change is made", () => {
  it("adds what was read and never overwrites the newer entry", () => {
    const draft = makeDraft();
    const cash = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
    const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID });
    const food = draft.createLedger({ name: "Food", group: CAPITAL_ACCOUNT_GROUP_ID });
    const read = cloneYearData(draft.data);
    delete draft.data.entriesLoaded[bank.id];
    draft.createSimpleVoucher({ date: new Date(2024, 4, 1), amount: 5, type: "DR", primaryBook: cash.id, primaryBookType: "account-book", secondaryBook: food.id, secondaryBookType: "ledger-book" } as never);
    read.entries[bank.id] = [{ id: "from-server" }] as never;
    read.entriesLoaded = { ...read.entriesLoaded, [bank.id]: true, gone: true };
    read.vouchers = { deleted: { id: "deleted" } } as never;

    const merged = mergeLoaded({ ...draft.data, vouchersLoaded: false }, { ...read, vouchersLoaded: true });
    expect(merged.entries[cash.id]).toHaveLength(1);
    expect(merged.accounts[cash.id].balance).toBe(-5);
    expect(merged.entries[bank.id]).toEqual([{ id: "from-server" }]);
    expect(merged.entriesLoaded.gone).toBeUndefined();
    expect(merged.vouchers.deleted).toBeUndefined();
    expect(Object.keys(merged.vouchers)).toHaveLength(1);
    expect(merged.vouchersLoaded).toBe(true);
  });
});

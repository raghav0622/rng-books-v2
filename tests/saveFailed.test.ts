import { describe, expect, it, vi } from "vitest";
import { APIError } from "@/rng-resource";
import { mergeLoaded } from "@/core/year/mergeLoaded";
import { SAVE_FAILED, reportSaveFailed } from "@/core/year/saveFailed";
import { cloneYearData } from "@/core/year/draft";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

describe("a change that could not be saved", () => {
  const told = (tell: () => void) => {
    const notes: string[] = [];
    const target = new EventTarget();
    target.addEventListener(SAVE_FAILED, (event) => notes.push((event as CustomEvent).detail));
    vi.stubGlobal("window", target);
    tell();
    vi.unstubAllGlobals();
    return notes;
  };

  it("is told in one sentence the user can act on", () => {
    expect(told(() => reportSaveFailed(new APIError("This year is locked.")))).toEqual(["Last change was not saved and is taken back. This year is locked."]);
    expect(told(() => reportSaveFailed(new Error("permission-denied")))).toEqual(["Last change was not saved and is taken back. Check the connection and try again."]);
    expect(told(() => reportSaveFailed(new Error("permission-denied"), "1 new entry was not added."))).toEqual(["Last change was not saved and is taken back. 1 new entry was not added."]);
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

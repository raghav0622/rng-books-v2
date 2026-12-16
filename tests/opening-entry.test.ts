import { describe, expect, it } from "vitest";
import type { AccountBook } from "@/core/account/_schema";
import { openingEntryForBook } from "@/core/fy/opening-entry";
import type { LedgerBook } from "@/core/ledger/_schema";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID } from "@/core/group/_schema";

const fyStart = new Date(2025, 3, 1);

function account(balance: number, nextBalance?: number): AccountBook {
  return {
    id: "a1",
    name: "Cash",
    group: BALANCE_SHEET_GROUP_ID,
    balance,
    locked: false,
    recordType: "account-book",
    transactionCount: nextBalance != null ? 1 : 0,
    transactions:
      nextBalance != null
        ? [
            {
              id: "t1",
              date: new Date(2024, 5, 1),
              amount: Math.abs(nextBalance),
              type: nextBalance >= 0 ? "CR" : "DR",
              particular: "x",
              primaryBook: "a1",
              primaryBookType: "account-book",
              transacionCategory: "simple",
              prevBalance: 0,
              nextBalance,
              serial: 1,
            },
          ]
        : [],
    open: true,
    openDate: new Date(2024, 3, 1),
  };
}

function ledger(balance: number): LedgerBook {
  return {
    id: "l1",
    name: "Party",
    group: CAPITAL_ACCOUNT_GROUP_ID,
    balance,
    locked: false,
    recordType: "ledger-book",
    transactionCount: 0,
    transactions: [],
  };
}

describe("openingEntryForBook", () => {
  it("skips opening when closing balance is zero", () => {
    expect(openingEntryForBook(account(0), fyStart)).toBeNull();
    expect(openingEntryForBook(ledger(0), fyStart)).toBeNull();
  });

  it("uses last transaction nextBalance over stale book.balance", () => {
    const book = account(999, 120);
    const opening = openingEntryForBook(book, fyStart)!;
    expect(opening.entry.nextBalance).toBe(120);
    expect(opening.entry.type).toBe("CR");
    expect(opening.entry.amount).toBe(120);
  });

  it("posts DR opening for negative carried balance", () => {
    const book = account(-80, -80);
    const opening = openingEntryForBook(book, fyStart)!;
    expect(opening.entry.type).toBe("DR");
    expect(opening.entry.amount).toBe(80);
    expect(opening.entry.nextBalance).toBe(-80);
  });

  it("falls back to book.balance when there are no transactions", () => {
    const opening = openingEntryForBook(ledger(45), fyStart)!;
    expect(opening.entry.type).toBe("CR");
    expect(opening.entry.nextBalance).toBe(45);
  });
});
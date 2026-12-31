import { describe, expect, it } from "vitest";
import { bookSummarySides } from "@/core/report-pdf/bookSummary";
import { assembleYear } from "@/core/year/watch";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

describe("book summary as a T-account", () => {
  it("adds up each other book on its side and balances with opening and closing", () => {
    const draft = makeDraft();
    const g1 = draft.createGroup({ name: "Cash", type: "Account", group: BALANCE_SHEET_GROUP_ID } as never).id;
    const g2 = draft.createGroup({ name: "Expenses", type: "Ledger", group: CAPITAL_ACCOUNT_GROUP_ID } as never).id;
    const cash = draft.createAccount({ name: "Cash Actual", group: g1 });
    const food = draft.createLedger({ name: "Food", group: g2 });
    const fees = draft.createLedger({ name: "Fees AEC", group: g2 });
    draft.createSpecialVoucher({ primaryBook: cash.id, primaryBookType: "account-book", transacionCategory: "open", type: "CR", amount: 1246, date: new Date(2024, 3, 1), particular: "Opening balance" } as never);
    const post = (day: number, book: string, type: "CR" | "DR", amount: number) =>
      draft.createSimpleVoucher({ date: new Date(2024, 3, day), amount, type, primaryBook: cash.id, primaryBookType: "account-book", secondaryBook: book, secondaryBookType: "ledger-book" } as never);
    post(1, food.id, "DR", 110);
    post(2, food.id, "DR", 90);
    post(17, fees.id, "CR", 50000);
    const fy = assembleYear(draft.data);
    const book = fy.accounts.find((b) => b.id === cash.id)!;
    const names = new Map([...fy.accounts, ...fy.ledgers].map((b) => [b.id, b.name]));
    const sides = bookSummarySides(book as never, names);
    expect(sides.left).toEqual([
      { name: "To Opening balance", balance: 1246, bold: true },
      { name: "To Fees AEC", balance: 50000 },
    ]);
    expect(sides.right).toEqual([
      { name: "By Food", balance: 200 },
      { name: "By Closing balance", balance: 51046, bold: true },
    ]);
    expect(sides.leftTotal).toBe(sides.rightTotal);
  });
});

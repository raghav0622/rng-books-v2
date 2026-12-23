import { describe, expect, it } from "vitest";
import { yearForPeriod } from "@/core/report/periodYear";
import { assembleYear } from "@/core/year/watch";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

function year() {
  const draft = makeDraft();
  const bankGroup = draft.createGroup({ name: "Bank Accounts", type: "Account", group: BALANCE_SHEET_GROUP_ID } as never).id;
  const expenses = draft.createGroup({ name: "Expenses", type: "Ledger", group: CAPITAL_ACCOUNT_GROUP_ID } as never).id;
  const bank = draft.createAccount({ name: "Bank", group: bankGroup });
  const rent = draft.createLedger({ name: "Rent", group: expenses });
  draft.createSpecialVoucher({ primaryBook: bank.id, primaryBookType: "account-book", transacionCategory: "open", type: "CR", amount: 10000, date: new Date(2024, 3, 1), particular: "Opening balance" } as never);
  const pay = (month: number, amount: number) =>
    draft.createSimpleVoucher({ date: new Date(2024, month, 10), amount, type: "DR", primaryBook: bank.id, primaryBookType: "account-book", secondaryBook: rent.id, secondaryBookType: "ledger-book" } as never);
  pay(4, 1000); // May
  pay(7, 2000); // Aug
  pay(10, 500); // Nov
  return { fy: assembleYear(draft.data), bankGroup };
}

describe("a report for one period", () => {
  it("keeps the whole year as it is", () => {
    const { fy } = year();
    expect(yearForPeriod(fy, new Date(2024, 3, 1), new Date(2025, 2, 31))).toBe(fy);
  });

  it("shows only the period's entries and balances on its last day", () => {
    const { fy, bankGroup } = year();
    const q2 = yearForPeriod(fy, new Date(2024, 6, 1), new Date(2024, 8, 30));
    const bank = q2.accounts.find((b) => b.name === "Bank")!;
    expect(bank.transactions.map((t) => t.amount)).toEqual([2000]);
    expect(bank.balance).toBe(7000);
    expect(bank.transactions[0].prevBalance).toBe(9000);
    expect(q2.groups.find((g) => g.id === bankGroup)!.balance).toBe(7000);
    expect(q2.ledgers.find((b) => b.name === "Rent")!.balance).toBe(fy.ledgers[0].transactions[1].nextBalance);
    expect(q2.transactions).toHaveLength(1);
    expect(q2.fyEnd.getMonth()).toBe(8);
  });

  it("carries the balance through a month with no entries", () => {
    const { fy } = year();
    const june = yearForPeriod(fy, new Date(2024, 5, 1), new Date(2024, 5, 30));
    const bank = june.accounts.find((b) => b.name === "Bank")!;
    expect(bank.transactions).toHaveLength(0);
    expect(bank.balance).toBe(9000);
  });
});

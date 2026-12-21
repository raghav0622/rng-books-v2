import { describe, expect, it } from "vitest";
import { cashFlow, topSpends } from "@/core/insights/cashflow";
import { assembleYear } from "@/core/year/watch";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

function year() {
  const draft = makeDraft();
  const group = (name: string, type: "Account" | "Ledger") =>
    draft.createGroup({ name, type, group: type === "Account" ? BALANCE_SHEET_GROUP_ID : CAPITAL_ACCOUNT_GROUP_ID } as never).id;
  const bankGroup = group("Bank Accounts", "Account");
  const cashGroup = group("Cash-in-Hand", "Account");
  const fixed = group("Fixed Assets", "Account");
  const loans = group("Secured Loans", "Account");
  const expenses = group("Indirect Expenses", "Ledger");
  const income = group("Direct Incomes", "Ledger");
  const bank = draft.createAccount({ name: "Bank", group: bankGroup });
  draft.createSpecialVoucher({
    primaryBook: bank.id,
    primaryBookType: "account-book",
    transacionCategory: "open",
    type: "CR",
    amount: 10000,
    date: new Date(2024, 3, 1),
    particular: "Opening balance",
  });
  const cash = draft.createAccount({ name: "Cash", group: cashGroup });
  const car = draft.createAccount({ name: "Car", group: fixed });
  const loan = draft.createAccount({ name: "Car loan", group: loans });
  const rent = draft.createLedger({ name: "Rent", group: expenses });
  const power = draft.createLedger({ name: "Electricity", group: expenses });
  const fees = draft.createLedger({ name: "Fees", group: income });
  const post = (type: "CR" | "DR", amount: number, a: { id: string; recordType: string }, b: { id: string; recordType: string }) =>
    draft.createSimpleVoucher({
      date: new Date(2024, 4, 1),
      amount,
      type,
      primaryBook: a.id,
      primaryBookType: a.recordType as never,
      secondaryBook: b.id,
      secondaryBookType: b.recordType as never,
    });
  post("CR", 100000, bank, fees);
  post("DR", 24000, bank, rent);
  post("DR", 3000, bank, power);
  post("DR", 5000, bank, cash); // own transfer: left out
  post("DR", 1000, cash, power);
  post("DR", 500000, bank, car);
  post("CR", 400000, bank, loan);
  return assembleYear(draft.data);
}

describe("cash flow", () => {
  it("sorts money by where it came from and went", () => {
    const fy = year();
    const flow = cashFlow(fy.accounts as never, fy.ledgers as never, fy.groups);
    expect(flow.opening).toBe(10000);
    const by = Object.fromEntries(flow.sections.map((s) => [s.title, s]));
    expect(by["Day-to-day (operating)"].net).toBe(100000 - 24000 - 3000 - 1000);
    expect(by["Day-to-day (operating)"].rows.find((r) => r.name === "Indirect Expenses")).toEqual({
      name: "Indirect Expenses",
      in: 0,
      out: 28000,
    });
    expect(by["Assets and investments (investing)"].net).toBe(-500000);
    expect(by["Loans and drawings (financing)"].net).toBe(400000);
    const cashAndBank = fy.accounts.filter((a) => a.name === "Bank" || a.name === "Cash").reduce((s, a) => s + a.balance, 0);
    expect(flow.closing).toBe(cashAndBank);
  });

  it("lists the biggest spends", () => {
    const fy = year();
    const spends = topSpends(fy.ledgers as never, fy.groups, 1);
    expect(spends.top).toEqual([{ id: expect.any(String), name: "Rent", amount: 24000 }]);
    expect(spends.rest).toBe(4000);
    expect(spends.total).toBe(28000);
  });
});

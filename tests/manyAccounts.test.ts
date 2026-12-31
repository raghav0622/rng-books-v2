import { describe, expect, it } from "vitest";
import { type AccountLine, accountProblems, makeAccounts, newAccountLine, pasteAccounts, readAccounts } from "@/core/book/manyAccounts";
import { assembleYear } from "@/core/year/watch";
import { BALANCE_SHEET_GROUP_ID, emptyYearData, makeDraft } from "./helpers/yearFixture";

const line = (own: Partial<AccountLine>): AccountLine => ({ ...newAccountLine(), ...own });

describe("many accounts in one go", () => {
  it("takes the group of the line above, and lines left empty are no accounts", () => {
    const read = readAccounts([line({ name: " Cash  box ", amountText: "5000" }), line({}), line({ name: "HDFC", groupId: "banks", amountText: "1200*2", type: "DR" }), line({ name: "SBI" })], "cash");
    expect(read.map(({ name, groupId, opening }) => [name, groupId, opening])).toEqual([["Cash box", "cash", 5000], ["HDFC", "banks", -2400], ["SBI", "banks", 0]]);
  });

  it("turns the side round for a minus amount", () => {
    expect(readAccounts([line({ name: "Loan", amountText: "-700" })], "g")[0].opening).toBe(-700);
  });

  it("says what is wrong with a line", () => {
    const lines = [line({ name: "cash" }), line({ name: "HDFC", amountText: "abc" }), line({ name: "hdfc" }), line({ amountText: "50" }), line({})];
    const all = accountProblems(lines, "g", ["Cash"]);
    expect(lines.map(({ key }) => all.get(key) ?? {})).toEqual([{ name: "There already" }, { amount: "Not an amount" }, { name: "Twice in the list" }, { name: "Type the name" }, {}]);
    expect(accountProblems([line({ name: "X" })], null, []).size).toBe(1);
  });

  it("reads names and balances pasted from Excel; Dr is what one has, Cr what one owes", () => {
    const got = pasteAccounts("Account\tBalance\r\nCash\t5,000\nCar loan\t₹ 2,00,000.50 Cr\nHDFC\t700\tDr\nOD\t-900\n\nFD\n");
    expect(got.map(({ name, amountText, type }) => [name, amountText, type])).toEqual([["Cash", "5000", "CR"], ["Car loan", "200000.50", "DR"], ["HDFC", "700", "CR"], ["OD", "900", "DR"], ["FD", "", "CR"]]);
  });

  it("makes them with their opening balances on the first day of the year", () => {
    const draft = makeDraft(emptyYearData());
    const day = new Date(2026, 3, 1);
    makeAccounts(draft, readAccounts([line({ name: "Cash", amountText: "5000" }), line({ name: "Loan", amountText: "800", type: "DR" }), line({ name: "FD" })], BALANCE_SHEET_GROUP_ID), day);
    const { accounts } = assembleYear(draft.data);
    expect(accounts.map(({ name, balance, transactions }) => [name, balance, transactions?.length ?? 0])).toEqual([["Cash", 5000, 1], ["Loan", -800, 1], ["FD", 0, 0]]);
    expect(accounts[0].transactions![0]).toMatchObject({ transacionCategory: "open", type: "CR", particular: "Opening balance" });
  });
});

import { describe, expect, it } from "vitest";
import { type BookLine, bookProblems, makeBooks, newBookLine, pasteBooks, readBooks } from "@/core/book/manyBooks";
import { assembleYear } from "@/core/year/watch";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, emptyYearData, makeDraft } from "./helpers/yearFixture";

const line = (own: Partial<BookLine>): BookLine => ({ ...newBookLine(), ...own });

describe("many books in one go", () => {
  it("takes the group of the line above, and lines left empty are no accounts", () => {
    const read = readBooks([line({ name: " Cash  box ", amountText: "5000" }), line({}), line({ name: "HDFC", groupId: "banks", amountText: "1200*2", type: "DR" }), line({ name: "SBI" })], "cash");
    expect(read.map(({ name, groupId, opening }) => [name, groupId, opening])).toEqual([["Cash box", "cash", 5000], ["HDFC", "banks", -2400], ["SBI", "banks", 0]]);
  });

  it("turns the side round for a minus amount", () => {
    expect(readBooks([line({ name: "Loan", amountText: "-700" })], "g")[0].opening).toBe(-700);
  });

  it("says what is wrong with a line", () => {
    const lines = [line({ name: "cash" }), line({ name: "HDFC", amountText: "abc" }), line({ name: "hdfc" }), line({ amountText: "50" }), line({})];
    const all = bookProblems(lines, "g", ["Cash"]);
    expect(lines.map(({ key }) => all.get(key) ?? {})).toEqual([{ name: "There already" }, { amount: "Not an amount" }, { name: "Twice in the list" }, { name: "Type the name" }, {}]);
    expect(bookProblems([line({ name: "X" })], null, []).size).toBe(1);
  });

  it("reads names and balances pasted from Excel; Dr is what one has, Cr what one owes", () => {
    const got = pasteBooks("account", "Account\tBalance\r\nCash\t5,000\nCar loan\t₹ 2,00,000.50 Cr\nHDFC\t700\tDr\nOD\t-900\n\nFD\n");
    expect(got.map(({ name, amountText, type }) => [name, amountText, type])).toEqual([["Cash", "5000", "CR"], ["Car loan", "200000.50", "DR"], ["HDFC", "700", "CR"], ["OD", "900", "DR"], ["FD", "", "CR"]]);
  });

  it("reads an amount without rupees in front of the paise", () => {
    expect(pasteBooks("account", "A\t.50\nB\t1,200.5 Dr\nC\t75\nD\tRs.500\nE\t₹.25").map(({ amountText }) => amountText)).toEqual([".50", "1200.5", "75", "500", ".25"]);
  });

  it("makes them with their opening balances on the first day of the year", () => {
    const draft = makeDraft(emptyYearData());
    const day = new Date(2026, 3, 1);
    makeBooks(draft, "account", readBooks([line({ name: "Cash", amountText: "5000" }), line({ name: "Loan", amountText: "800", type: "DR" }), line({ name: "FD" })], BALANCE_SHEET_GROUP_ID), day);
    const { accounts } = assembleYear(draft.data);
    expect(accounts.map(({ name, balance, transactions }) => [name, balance, transactions?.length ?? 0])).toEqual([["Cash", 5000, 1], ["Loan", -800, 1], ["FD", 0, 0]]);
    expect(accounts[0].transactions![0]).toMatchObject({ transacionCategory: "open", type: "CR", particular: "Opening balance" });
  });

  it("takes only the names for ledgers, one on each row; commas stay in a name", () => {
    const got = pasteBooks("ledger", "Ledger\tBalance\r\nSharma Traders, Jaipur\t5,000 Cr\r\n\r\nOffice rent\t-90\n");
    expect(got.map(({ name, amountText, type }) => [name, amountText, type])).toEqual([["Sharma Traders, Jaipur", "", "CR"], ["Office rent", "", "CR"]]);
    expect(pasteBooks("ledger", "A\nB\n").map(({ name }) => name)).toEqual(["A", "B"]);
  });

  it("makes ledgers in their groups", () => {
    const draft = makeDraft(emptyYearData());
    makeBooks(draft, "ledger", readBooks([line({ name: "Rent" }), line({ name: "Salary" })], CAPITAL_ACCOUNT_GROUP_ID), new Date(2026, 3, 1));
    const { accounts, ledgers } = assembleYear(draft.data);
    expect(accounts).toEqual([]);
    expect(ledgers.map(({ name, group, balance }) => [name, group, balance])).toEqual([["Rent", CAPITAL_ACCOUNT_GROUP_ID, 0], ["Salary", CAPITAL_ACCOUNT_GROUP_ID, 0]]);
  });
});

import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { accountTransfers, transferAccounts, transferPairs, transfersOf } from "@/core/book/accountTransfers";
import { fillWorkbook } from "@/core/report-excel/buildWorkbook";
import { bookSummarySides, combinedParts, combinedSummary, summarySides } from "@/core/report-pdf/bookSummary";
import { yearForPeriod } from "@/core/report/periodYear";
import { assembleYear } from "@/core/year/watch";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

function sample() {
  const draft = makeDraft();
  const cash = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
  const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID });
  const food = draft.createLedger({ name: "Food", group: CAPITAL_ACCOUNT_GROUP_ID });
  const fees = draft.createLedger({ name: "Fees", group: CAPITAL_ACCOUNT_GROUP_ID });
  draft.createSpecialVoucher({ primaryBook: cash.id, primaryBookType: "account-book", transacionCategory: "open", type: "CR", amount: 1000, date: new Date(2024, 3, 1), particular: "Opening balance" } as never);
  const post = (month: number, from: string, to: string, kind: string, type: "CR" | "DR", amount: number) =>
    draft.createSimpleVoucher({ date: new Date(2024, month, 5), amount, type, primaryBook: from, primaryBookType: "account-book", secondaryBook: to, secondaryBookType: kind } as never);
  post(3, bank.id, fees.id, "ledger-book", "CR", 5000);
  post(3, cash.id, food.id, "ledger-book", "DR", 200);
  post(4, bank.id, food.id, "ledger-book", "DR", 300);
  post(4, cash.id, bank.id, "account-book", "DR", 700.1); // cash put in the bank
  post(5, cash.id, bank.id, "account-book", "CR", 50); // drawn from the bank
  const fy = assembleYear(draft.data);
  return { fy, cash, bank, food, names: new Map([...fy.accounts, ...fy.ledgers].map((b) => [b.id, b.name])) };
}

describe("several books as one", () => {
  it("adds up the books and leaves out entries between them", () => {
    const { fy, names } = sample();
    const all = combinedSummary(fy.accounts as never, "account", names);
    expect(all.left).toEqual([
      { name: "By Opening balance", balance: 1000, bold: true },
      { name: "By Fees", balance: 5000 },
    ]);
    expect(all.right).toEqual([
      { name: "To Food", balance: 500 },
      { name: "To Closing balance", balance: 5500, bold: true },
    ]);
    expect(all.leftTotal).toBe(all.rightTotal);
    expect(all.transfers).toBe(750.1);
    const { opening, dr, cr, closing } = all.total;
    expect(opening + dr - cr).toBeCloseTo(closing, 2);
  });

  it("balances for ledgers and for one month", () => {
    const { fy, names } = sample();
    const may = yearForPeriod(fy as never, new Date(2024, 4, 1), new Date(2024, 4, 31));
    for (const year of [fy, may]) {
      for (const part of combinedParts(year.accounts as never, year.ledgers as never)) {
        const all = combinedSummary(part.books, part.kind, names);
        expect(all.leftTotal).toBeCloseTo(all.rightTotal, 2);
        part.books.forEach((book) => {
          const one = bookSummarySides(book, names);
          expect(one.leftTotal).toBeCloseTo(one.rightTotal, 2);
        });
      }
    }
    expect(combinedParts([fy.accounts[0]] as never, [])).toEqual([]);
  });
});

describe("net amounts", () => {
  it("shows a book with entries both ways once, and drops one that comes to nil", () => {
    const { fy, cash, bank, food, names } = sample();
    const entry = (id: string, other: string, type: "CR" | "DR", amount: number) =>
      ({ id, primaryBook: cash.id, primaryBookType: "account-book", secondaryBook: other, secondaryBookType: "ledger-book", transacionCategory: "simple", type, amount });
    const sides = summarySides({
      bookId: cash.id, kind: "account", names, opening: 0, closing: -52260,
      entries: [entry("a", food.id, "DR", 68760), entry("b", food.id, "CR", 16500), entry("c", bank.id, "CR", 10), entry("d", bank.id, "DR", 10)] as never,
    });
    expect(fy.accounts).toHaveLength(2);
    expect(sides.left).toEqual([{ name: "By Closing balance", balance: 52260, bold: true }]);
    expect(sides.right).toEqual([{ name: "To Food", balance: 52260 }]);
  });
});

describe("account to account entries", () => {
  it("lists each once with where the money left and where it came", () => {
    const { fy, cash, bank, names } = sample();
    const fromVouchers = accountTransfers(fy.transactions);
    const fromBooks = transfersOf(fy.accounts as never);
    const short = (rows: typeof fromBooks | typeof fromVouchers) => rows.map(({ from, to, amount }) => ({ from, to, amount }));
    const expected = [
      { from: cash.id, to: bank.id, amount: 700.1 },
      { from: bank.id, to: cash.id, amount: 50 },
    ];
    expect(short(fromVouchers)).toEqual(expected);
    expect(short(fromBooks)).toEqual(expected);
    // The bank's own copies read the same way round.
    expect(short(transfersOf(fy.accounts.filter((b) => b.id === bank.id) as never))).toEqual(expected);
    expect(transferPairs(fromBooks, names).map((p) => [names.get(p.from), names.get(p.to), p.count, p.amount])).toEqual([
      ["Bank", "Cash", 1, 50],
      ["Cash", "Bank", 1, 700.1],
    ]);
    const each = transferAccounts(fromBooks, names);
    expect(each.map(({ name, dr, cr, net }) => [name, dr, cr, net])).toEqual([["Bank", 700.1, 50, 650.1], ["Cash", 50, 700.1, -650.1]]);
    expect(each.reduce((sum, row) => sum + row.net, 0)).toBe(0);
  });
});

describe("Excel, only summary", () => {
  it("has the combined, separate and account to account sheets", () => {
    const { fy } = sample();
    const book = fillWorkbook(new ExcelJS.Workbook(), fy as never, {
      title: "Summary", statements: false, summaries: false, entries: false, transfers: true,
      bookSummary: { separate: true, combined: true },
      bookIds: [...fy.accounts, ...fy.ledgers].map((b) => b.id),
    });
    expect(book.worksheets.map((s) => s.name)).toEqual(["Accounts combined", "Ledgers combined", "Book summaries", "Account to account"]);
  });
});

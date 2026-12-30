import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import type { Letter } from "@/core/letters/confirmation";
import { letterPaper } from "@/core/letters/letterPaper";
import { fillWorkbook } from "@/core/report-excel/buildWorkbook";
import { summarySides } from "@/core/report-pdf/bookSummary";
import type { ReportConfig } from "@/core/report-pdf/config";
import type { Paper } from "@/core/report-pdf/pdfFile";
import type { Pen } from "@/core/report-pdf/pen";
import { makeReport } from "@/core/report-pdf/report";
import { type StatementItem, groupedStatementSides, statementSides } from "@/core/report-pdf/statementLines";
import { GREEN_BAR, RED_BAR } from "@/core/theme/tokens";
import { crThenDr } from "@/core/utils/drcr";
import { ACCOUNT_TRANSACTION_IMPORT_HEADERS, TRANSACTION_IMPORT_HEADERS } from "@/core/voucher/importTransactionsExcel";
import { assembleYear } from "@/core/year/watch";
import { type Said, readPaper } from "./helpers/readPaper";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, emptyYearData, makeDraft } from "./helpers/yearFixture";

/** A year with every table in it that has a Cr and a Dr side. Each amount is there once, so it can be found. `more`: so many times three entries in April and in May. */
function sample(more = 0) {
  const draft = makeDraft(emptyYearData({ name: "2026-27", fyStart: new Date(2026, 3, 1), fyEnd: new Date(2027, 2, 31) }));
  const office = draft.createGroup({ name: "Office", type: "Ledger", summarize: true, group: CAPITAL_ACCOUNT_GROUP_ID } as never).id;
  const cash = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID }).id;
  const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID }).id;
  const fees = draft.createLedger({ name: "Fees", group: CAPITAL_ACCOUNT_GROUP_ID }).id;
  const tea = draft.createLedger({ name: "Tea", group: office }).id;
  const refund = draft.createLedger({ name: "Refund", group: office }).id;
  const post = (month: number, book: string, other: string, kind: string, type: "CR" | "DR", amount: number) =>
    draft.createSimpleVoucher({ date: new Date(2026, month, 5), amount, type, primaryBook: book, primaryBookType: "account-book", secondaryBook: other, secondaryBookType: kind } as never);
  post(3, bank, fees, "ledger-book", "CR", 9000); // earned
  post(4, bank, tea, "ledger-book", "DR", 210); // spent
  post(5, cash, refund, "ledger-book", "CR", 130); // got back
  post(6, cash, bank, "account-book", "CR", 2400); // drawn from the bank
  for (let at = 1; at <= more; at += 1) [3, 4].forEach((month) => (post(month, bank, fees, "ledger-book", "CR", at), post(month, bank, fees, "ledger-book", "DR", at * 500), post(month, bank, tea, "ledger-book", "DR", at)));
  const company = { id: "c", name: "Asha Sharma", panCard: "ABCPE1234F", fy: [], userId: "u" };
  const fy = { ...assembleYear(draft.data), company } as never as Parameters<typeof makeReport>[0];
  return { fy, cash, bank, fees, all: [cash, bank, fees, tea, refund] };
}
const { fy, bank, all } = sample();
/** Enough entries for each month to have a line of its own over them. */
const busy = sample(4);
const nothing = { title: "Report", statements: false, summaries: false, entries: false, index: false };
const paperOf = (config: Partial<ReportConfig>) => makeReport(fy, { ...nothing, bookIds: all, ...config });

/** The lines of a paper that have all these words, or begin with them, each word where it stands. */
function linesWith(paper: Paper, words: string[]) {
  const lines = new Map<string, Said[]>();
  readPaper(paper).said.forEach((one) => {
    const key = `${one.page}:${one.base.toFixed(1)}`;
    lines.set(key, [...(lines.get(key) ?? []), one]);
  });
  const found = Array.from(lines.values()).map((line) => words.map((word) => line.find((one) => one.words === word))).filter((line): line is Said[] => line.every(Boolean));
  expect(found.length, `no line with ${words.join(", ")}`).toBeGreaterThan(0);
  return found;
}
/** These words stand on one line from left to right. */
const inOrder = (paper: Paper, ...words: string[]) =>
  linesWith(paper, words).forEach((line) => {
    const at = line.map((one) => one.from);
    expect(at, words.join(", ")).toEqual([...at].sort((a, b) => a - b));
  });

describe("Cr stands on the left and Dr on the right", () => {
  it("for the two halves of a statement: what an account owes and what a ledger earned is its Cr side", () => {
    expect(crThenDr("minus", "plus", "account")).toEqual(["minus", "plus"]);
    expect(crThenDr("minus", "plus", "ledger")).toEqual(["plus", "minus"]);
  });

  it("in the summary of a book", () => {
    const entry = (type: "CR" | "DR", other: string, amount: number) => ({ primaryBook: "a", primaryBookType: "account-book", secondaryBook: other, secondaryBookType: "ledger-book", transacionCategory: "simple", type, amount, date: new Date(2026, 3, 5) });
    const names = new Map([["fees", "Fees"], ["tea", "Tea"]]);
    const of = (kind: "account" | "ledger", closing: number) => {
      const { left, right } = summarySides({ bookId: "a", kind, names, opening: 100, closing, entries: [entry("CR", "fees", 50), entry("DR", "tea", 20)] as never });
      return [left, right].map((lines) => lines.map((line) => line.name));
    };
    // An account opens and gains on the Dr side, a ledger on the Cr side.
    expect(of("account", 130)).toEqual([["To Tea", "To Closing balance"], ["By Opening balance", "By Fees"]]);
    expect(of("ledger", 130)).toEqual([["To Opening balance", "To Fees"], ["By Tea", "By Closing balance"]]);
  });

  it("in the lines of the statements, for accounts and for ledgers", () => {
    const watch = [{ id: "p", name: "Plus", balance: 70, recordType: "ledger-book" }, { id: "m", name: "Minus", balance: -20, recordType: "ledger-book" }] as never as StatementItem[];
    [statementSides, groupedStatementSides].forEach((sidesOf) => {
      const of = (kind: "account" | "ledger") => {
        const { left, right, leftTotal, rightTotal } = sidesOf(watch, { kind, crForwardLabel: "Over", drForwardLabel: "Short" });
        expect([leftTotal, rightTotal]).toEqual([70, 70]);
        return [left, right].map((lines) => lines.map((line) => line.name));
      };
      expect(of("account")).toEqual([["Minus", "Over"], ["Plus"]]);
      expect(of("ledger")).toEqual([["Plus"], ["Minus", "Over"]]);
    });
  });
});

describe("Cr left and Dr right in the PDF", () => {
  it("in both statements and in the groups under them", () => {
    const paper = paperOf({ statements: true, summaries: true });
    inOrder(paper, "Liabilities", "Assets");
    inOrder(paper, "Cr: capital and income", "Dr: drawings and losses");
    inOrder(paper, "Cr", "Dr");
    // Each name on its own side: Office as one line came to less than nothing, its Refund did not.
    inOrder(paper, "Fees", "Office");
    inOrder(paper, "Refund", "Tea");
  });

  it("in the statement of one book: its figures, its table and its totals", () => {
    const paper = paperOf({ bookIds: [bank], entries: true, bookSummary: { separate: true, combined: false } });
    inOrder(paper, "Opening balance", "Cr", "Dr", "Closing balance");
    inOrder(paper, "Cr", "net amounts ₹", "Dr");
    inOrder(paper, "To Tea", "By Fees");
    // Where they stand one under the other, Cr is the first too: the months of the book, and the totals of its entries.
    const { said } = readPaper(paper);
    const months = said.filter((one) => one.from < 40 && ["Cr", "Dr", "Balance"].includes(one.words) && one.base > said.find((month) => month.words === "Apr")!.base).slice(0, 3);
    expect(months.map((one) => one.words)).toEqual(["Cr", "Dr", "Balance"]);
    const [cr, dr] = ["Total Cr", "Total Dr"].map((words) => said.find((one) => one.words === words)!);
    expect(cr.base).toBeLessThan(dr.base);
  });

  it("in the bars of a book's months: an account's Cr is what went out, a ledger's what came in", () => {
    const bars = (book: string) => {
      const found: { x: number; colour?: string }[] = [];
      const pen: Pen = { text: () => undefined, line: () => undefined, link: () => undefined, within: (_x, _y, _w, _h, _round, inside) => inside(), box: (x, _y, _w, _h, look) => void found.push({ x, colour: look?.fill }) };
      makeReport(busy.fy, { ...nothing, bookIds: [book], entries: true }).pages[0](pen);
      const names = new Map([[GREEN_BAR, "in"], [RED_BAR, "out"]]);
      return found.filter((bar) => names.has(bar.colour ?? "")).sort((a, b) => a.x - b.x).slice(0, 2).map((bar) => names.get(bar.colour!));
    };
    expect([bars(busy.bank), bars(busy.fees)]).toEqual([["out", "in"], ["in", "out"]]);
  });

  it("in the head of every book, and over the entries of every month", () => {
    const paper = makeReport(busy.fy, { ...nothing, bookIds: [busy.bank, busy.cash], entries: true });
    inOrder(paper, "Cr", "Dr", "27 entries");
    inOrder(paper, "Apr 2026", "Cr", "Dr");
    inOrder(paper, "May 2026", "Cr", "Dr");
  });

  it("in several books as one, and in the table of what each brought", () => {
    const paper = paperOf({ bookSummary: { separate: false, combined: true } });
    inOrder(paper, "Cr", "net amounts ₹", "Dr");
    inOrder(paper, "Book", "Opening", "Cr", "Dr", "Closing");
    // The amounts stand under their own words.
    const [heads] = linesWith(paper, ["Book", "Cr", "Dr"]);
    const [row] = linesWith(paper, ["Bank", "2,610.00", "9,000.00"]);
    expect(row[1].to).toBeCloseTo(heads[1].to, 1);
    expect(row[2].to).toBeCloseTo(heads[2].to, 1);
  });

  it("where the entries stand under their heads: the Cr side comes first", () => {
    const { said } = readPaper(paperOf({ bookSummary: { separate: false, combined: true, nested: true } }));
    const words = said.map((one) => one.words);
    expect(words.indexOf("Cr side")).toBeGreaterThan(-1);
    expect(words.indexOf("Cr side")).toBeLessThan(words.indexOf("Dr side"));
  });

  it("in account to account, each amount under its own word", () => {
    const paper = paperOf({ transfers: true });
    inOrder(paper, "Cr ₹", "Dr ₹");
    const [[cr, dr]] = linesWith(paper, ["Cr ₹", "Dr ₹"]);
    const amounts = readPaper(paper).said.filter((one) => one.words === "2,400.00");
    // Cash got the money: Dr on its line. Then "To" the bank: Cr on the line below. Then both totals.
    expect(amounts.slice(0, 2).map((one) => Math.round(one.to))).toEqual([Math.round(dr.to), Math.round(cr.to)]);
    expect(amounts[0].base).toBeLessThan(amounts[1].base);
  });

  it("in the letter to a party", () => {
    const letter: Letter = { opening: 500, dr: 70, cr: 30, closing: 540, lines: [{ date: new Date(2026, 5, 1), text: "Bill", dr: 70, cr: 0, balance: 570 }, { date: new Date(2026, 6, 1), text: "Paid", dr: 0, cr: 30, balance: 540 }] };
    const paper = letterPaper({ letter, kind: "account", company: "Asha Sharma", party: "Ravi Traders", from: new Date(2026, 3, 1), asOn: new Date(2026, 11, 28), entries: true });
    inOrder(paper, "Particulars", "Cr ₹", "Dr ₹", "Balance ₹");
    const [[cr, dr]] = linesWith(paper, ["Cr ₹", "Dr ₹"]);
    expect(linesWith(paper, ["Bill", "70.00"])[0][1].to).toBeCloseTo(dr.to, 1);
    expect(linesWith(paper, ["Paid", "30.00"])[0][1].to).toBeCloseTo(cr.to, 1);
    inOrder(paper, "Closing balance", "30.00", "70.00");
  });
});

describe("Credit left and Debit right in Excel", () => {
  const sheets = (config: Partial<ReportConfig>) => fillWorkbook(new ExcelJS.Workbook(), fy, { ...nothing, bookIds: all, ...config });
  const cells = (sheet: ExcelJS.Worksheet, row: number) => Array.from({ length: 12 }, (_, at) => sheet.getRow(row).getCell(at + 1).value);
  const rows = (sheet: ExcelJS.Worksheet) => Array.from({ length: sheet.rowCount }, (_, at) => cells(sheet, at + 1));
  /** What stands under a heading in the row that begins with, or has, this word. */
  const under = (sheet: ExcelJS.Worksheet, heading: string, word: string) => {
    const table = rows(sheet);
    const head = table.find((row) => row.includes(heading))!;
    return table.find((row, at) => at > table.indexOf(head) && row.includes(word))![head.indexOf(heading)];
  };
  const crFirst = (sheet: ExcelJS.Worksheet, cr = "Credit", dr = "Debit") => {
    const heads = rows(sheet).filter((row) => row.includes(cr) || row.includes(dr));
    expect(heads.length, sheet.name).toBeGreaterThan(0);
    heads.forEach((row) => {
      expect(row.indexOf(cr), sheet.name).toBeGreaterThan(-1);
      expect(row.indexOf(cr), sheet.name).toBeLessThan(row.indexOf(dr));
    });
  };

  it("in the statements, the groups, the trial balance and the entries", () => {
    const book = sheets({ statements: true, summaries: true, entries: true, transfers: true });
    const capital = book.getWorksheet("Capital Account")!;
    crFirst(capital, "Cr · Capital & income", "Dr · Drawings & losses");
    expect(rows(capital).find((row) => row[0] === "Fees")![1]).toBe(9000);
    expect(rows(book.getWorksheet("Balance Sheet")!)[3].slice(0, 4)).toEqual(["Liabilities", "Amount", "Assets", "Amount"]);

    const groups = book.getWorksheet("Group totals")!;
    crFirst(groups);
    expect([under(groups, "Credit", "Refund"), under(groups, "Debit", "Refund")]).toEqual([130, null]);
    expect([under(groups, "Credit", "Tea"), under(groups, "Debit", "Tea")]).toEqual([null, 210]);

    const trial = book.getWorksheet("Trial Balance")!;
    crFirst(trial);
    expect([under(trial, "Credit", "Bank"), under(trial, "Debit", "Bank")]).toEqual([null, 6390]);
    expect([under(trial, "Credit", "Fees"), under(trial, "Debit", "Fees")]).toEqual([9000, null]);

    const entries = book.getWorksheet("Book statements")!;
    crFirst(entries);
    expect([under(entries, "Credit", "Tea"), under(entries, "Debit", "Tea")]).toEqual([210, null]);

    const moved = book.getWorksheet("Account to account")!;
    crFirst(moved, "Cr", "Dr");
    expect([under(moved, "Cr", "Cash Dr"), under(moved, "Dr", "Cash Dr")]).toEqual([null, 2400]);
    expect([under(moved, "Cr", "   To Bank"), under(moved, "Dr", "   To Bank")]).toEqual([2400, null]);
  });

  it("in the summaries, with the entries under their heads and without", () => {
    const plain = sheets({ bookSummary: { separate: true, combined: true } });
    crFirst(plain.getWorksheet("Book summaries")!, "Cr", "Dr");
    const one = plain.getWorksheet("Accounts combined")!;
    crFirst(one, "Cr", "Dr");
    crFirst(one);
    // Cr and Dr stand beside each other, between what was there and what is left.
    expect(rows(one).find((row) => row.includes("Credit"))!.slice(0, 5)).toEqual(["Book", "Opening", "Credit", "Debit", "Closing"]);
    expect([under(one, "Credit", "Bank"), under(one, "Debit", "Bank")]).toEqual([2610, 9000]);

    const nested = sheets({ bookSummary: { separate: false, combined: true, nested: true } }).getWorksheet("Accounts combined")!;
    crFirst(nested);
    expect([under(nested, "Credit", "Bank"), under(nested, "Debit", "Bank")]).toEqual([2610, 9000]);
    const first = rows(nested).map((row) => row[0]);
    expect(first.indexOf("Cr side")).toBeLessThan(first.indexOf("Dr side"));
  });

  it("in the template to fill in, as it always was: amounts pasted into it stay on their side", () => {
    expect(TRANSACTION_IMPORT_HEADERS).toEqual(["Date", "Book", "Particular", "CR", "DR", "Link Book"]);
    expect(ACCOUNT_TRANSACTION_IMPORT_HEADERS).toEqual(["Date", "Particular", "CR", "DR", "Link Book"]);
  });
});

import ExcelJS from "exceljs";
import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/app/fonts/fonts", () => ({ default: { style: { fontFamily: "Hanken" }, className: "" } }));

import { EntryName } from "@/core/book/EntryLine";
import type { Letter } from "@/core/letters/confirmation";
import { letterPaper } from "@/core/letters/letterPaper";
import { fillWorkbook } from "@/core/report-excel/buildWorkbook";
import { summarySides } from "@/core/report-pdf/bookSummary";
import type { ReportConfig } from "@/core/report-pdf/config";
import type { Paper } from "@/core/report-pdf/pdfFile";
import type { Pen } from "@/core/report-pdf/pen";
import { makeReport } from "@/core/report-pdf/report";
import { GREEN_BAR, RED_BAR } from "@/core/theme/tokens";
import { DR_CR, drThenCr, fromTo } from "@/core/utils/drcr";
import { EntriesTable } from "@/core/voucher/components/EntriesTable";
import { VoucherCard } from "@/core/voucher/components/VoucherCard";
import { ACCOUNT_TRANSACTION_IMPORT_HEADERS, TRANSACTION_IMPORT_HEADERS } from "@/core/voucher/importTransactionsExcel";
import { assembleYear } from "@/core/year/watch";
import { type Said, readPaper } from "./helpers/readPaper";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, emptyYearData, makeDraft } from "./helpers/yearFixture";

/** A year with every table in it that has a Dr and a Cr side. Each amount is there once, so it can be found. `more`: so many times three entries in April and in May. */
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
const { fy, bank, fees, all } = sample();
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

/** The words of a part of a page. */
const shown = (element: ReactElement) => renderToStaticMarkup(element).replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("the books read as an Indian ledger does: Dr on the left with From, Cr on the right with To", () => {
  it("has the plus of an account on its Dr side, and that of a ledger on its Cr side", () => {
    expect(DR_CR).toEqual(["Dr", "Cr"]);
    expect(drThenCr("minus", "plus", "account")).toEqual(["plus", "minus"]);
    expect(drThenCr("minus", "plus", "ledger")).toEqual(["minus", "plus"]);
    expect(DR_CR.map(fromTo)).toEqual(["From", "To"]);
  });

  it("in the summary of a book", () => {
    const entry = (type: "CR" | "DR", other: string, amount: number) => ({ primaryBook: "a", primaryBookType: "account-book", secondaryBook: other, secondaryBookType: "ledger-book", transacionCategory: "simple", type, amount, date: new Date(2026, 3, 5) });
    const names = new Map([["fees", "Fees"], ["tea", "Tea"]]);
    const of = (kind: "account" | "ledger", closing: number) => {
      const { left, right } = summarySides({ bookId: "a", kind, names, opening: 100, closing, entries: [entry("CR", "fees", 50), entry("DR", "tea", 20)] as never });
      return [left, right].map((lines) => lines.map((line) => line.name));
    };
    // An account opens and gains on the Dr side, a ledger on the Cr side. Each closes on the other one.
    expect(of("account", 130)).toEqual([["Opening balance", "From Fees"], ["To Tea", "Closing balance"]]);
    expect(of("ledger", 130)).toEqual([["From Tea", "Closing balance"], ["Opening balance", "To Fees"]]);
  });

  it("in the entries of a book, which say where the money went: From on its Dr side, To on its Cr side", () => {
    const of = (kind: "account" | "ledger", type: "CR" | "DR") => shown(h(EntryName, { row: { type } as never, kind, other: { name: "Fees" } as never }));
    expect([of("account", "CR"), of("account", "DR")]).toEqual(["From Fees", "To Fees"]);
    expect([of("ledger", "CR"), of("ledger", "DR")]).toEqual(["To Fees", "From Fees"]);
  });

  it("and an entry by itself has the book debited, and under it From and the one credited", () => {
    const names: Record<string, string> = { bank: "Bank", fees: "Fees", tea: "Tea", cash: "Cash" };
    const of = (type: "CR" | "DR", primaryBook: string, secondaryBook: string, secondaryBookType: string) => {
      const row = { date: new Date(2026, 3, 5), amount: 500, type, primaryBook, primaryBookType: "account-book", secondaryBook, secondaryBookType, transacionCategory: "simple" };
      return shown(h(VoucherCard, { row: row as never, bookOf: (id: string) => ({ name: names[id], href: "" }) }));
    };
    expect(of("CR", "bank", "fees", "ledger-book")).toMatch(/^Bank Dr From Fees /);
    expect(of("DR", "bank", "tea", "ledger-book")).toMatch(/^Tea Dr From Bank /);
    expect(of("CR", "cash", "bank", "account-book")).toMatch(/^Cash Dr From Bank /);
  });

  it("and in the table of all entries: the book debited in the first column, the one credited in the next", () => {
    vi.stubGlobal("window", { innerHeight: 800 });
    const names: Record<string, string> = { bank: "Bank", tea: "Tea" };
    const row = { id: "1", date: new Date(2026, 3, 5), amount: 500, type: "DR", primaryBook: "bank", primaryBookType: "account-book", secondaryBook: "tea", secondaryBookType: "ledger-book", transacionCategory: "simple", particular: "Milk" };
    const open = { id: "2", date: new Date(2026, 3, 1), amount: 900, type: "CR", primaryBook: "bank", primaryBookType: "account-book", transacionCategory: "open", particular: "Opening balance" };
    const table = (folded: boolean) =>
      shown(h(EntriesTable, { sections: [{ title: "April 2026", rows: [row, open] as never, folded }], reset: "", deps: [], sort: { key: "date", dir: "asc" }, onSort: () => undefined, bookOf: (id: string) => ({ name: names[id], href: "" }), noteOf: () => undefined, actions: () => null }));
    expect(table(false)).toMatch(/Dr book Cr book .*April 2026 2 entries 05-04-26 Tea Bank Milk 500 .*Bank Opening balance 900 \.00 Dr/);
    expect(table(true)).not.toContain("Tea");
    vi.unstubAllGlobals();
  });
});

describe("Dr left and Cr right in the PDF", () => {
  it("in the Capital A/c and in the groups under it, while the Balance Sheet has its Liabilities on the left", () => {
    const paper = paperOf({ statements: true, summaries: true });
    inOrder(paper, "Liabilities", "Assets");
    inOrder(paper, "Dr: drawings and losses", "Cr: capital and income");
    // Each name on its own side: Office as one line came to less than nothing, its Refund did not.
    inOrder(paper, "Office", "Fees");
    inOrder(paper, "Tea", "Refund");
  });

  it("in the statement of one book, an account or a ledger: its figures, its months, its table and its totals", () => {
    const of = (year: typeof fy, book: string) => makeReport(year, { ...nothing, bookIds: [book], entries: true, bookSummary: { separate: true, combined: false } });
    inOrder(of(fy, bank), "From Fees", "Office");
    inOrder(of(fy, fees), "Closing balance", "To Bank");
    [busy.bank, busy.fees].forEach((book) => {
      const paper = of(busy.fy, book);
      inOrder(paper, "Opening balance", "Dr", "Cr", "Closing balance");
      inOrder(paper, "Dr", "net amounts ₹", "Cr");
      // Where they stand one under the other, Dr is the first too: the months of the book, and the totals of its entries.
      const { said } = readPaper(paper);
      const months = said.filter((one) => one.from < 40 && ["Cr", "Dr", "Balance"].includes(one.words) && one.base > said.find((month) => month.words === "Apr")!.base).slice(0, 3);
      expect(months.map((one) => one.words)).toEqual(["Dr", "Cr", "Balance"]);
      const [dr, cr] = ["Total Dr", "Total Cr"].map((words) => said.find((one) => one.words === words)!);
      expect(dr.base).toBeLessThan(cr.base);
    });
  });

  it("in the bars of a book's months: an account's Dr is what came in, a ledger's what went out", () => {
    const bars = (book: string) => {
      const found: { x: number; colour?: string }[] = [];
      const pen: Pen = { text: () => undefined, line: () => undefined, link: () => undefined, within: (_x, _y, _w, _h, _round, inside) => inside(), box: (x, _y, _w, _h, look) => void found.push({ x, colour: look?.fill }) };
      makeReport(busy.fy, { ...nothing, bookIds: [book], entries: true }).pages[0](pen);
      const names = new Map([[GREEN_BAR, "in"], [RED_BAR, "out"]]);
      return found.filter((bar) => names.has(bar.colour ?? "")).sort((a, b) => a.x - b.x).slice(0, 2).map((bar) => names.get(bar.colour!));
    };
    expect([bars(busy.bank), bars(busy.fees)]).toEqual([["in", "out"], ["out", "in"]]);
  });

  it("in the head of every book, and over the entries of every month", () => {
    const paper = makeReport(busy.fy, { ...nothing, bookIds: [busy.bank, busy.cash], entries: true });
    inOrder(paper, "Dr", "Cr", "27 entries");
    inOrder(paper, "Apr 2026", "Dr", "Cr");
    inOrder(paper, "May 2026", "Dr", "Cr");
  });

  it("in several books as one, and in the table of what each brought", () => {
    const paper = paperOf({ bookSummary: { separate: false, combined: true } });
    inOrder(paper, "Dr", "net amounts ₹", "Cr");
    inOrder(paper, "Book", "Opening", "Dr", "Cr", "Closing");
    // The amounts stand under their own words.
    const [heads] = linesWith(paper, ["Book", "Dr", "Cr"]);
    const [row] = linesWith(paper, ["Bank", "9,000.00", "2,610.00"]);
    expect(row[1].to).toBeCloseTo(heads[1].to, 1);
    expect(row[2].to).toBeCloseTo(heads[2].to, 1);
  });

  it("where the entries stand under their heads: the Dr side comes first, and every entry says the book it was made in", () => {
    const { said } = readPaper(paperOf({ bookSummary: { separate: false, combined: true, nested: true } }));
    const words = said.map((one) => one.words);
    expect(words.indexOf("Dr side")).toBeGreaterThan(-1);
    expect(words.indexOf("Dr side")).toBeLessThan(words.indexOf("Cr side"));
    const all = words.join(" ").replace(/\s+/g, " ");
    expect(all).toContain("From Fees 9,000.00 05 Apr To Bank 9,000.00");
    // The heading of the part is never left alone at the end of a page, and the totals come before the entries.
    const heading = said.find((one) => one.words.endsWith("entries by group"))!;
    expect(heading.page).toBe(said.find((one) => one.words === "Dr side")!.page);
    expect(all.indexOf("net amounts")).toBeLessThan(all.indexOf("entries by group"));
    expect(all).toContain("To Tea 210.00 05 May From Bank 210.00");
  });

  it("in account to account, each amount under its own word", () => {
    const paper = paperOf({ transfers: true });
    inOrder(paper, "Dr ₹", "Cr ₹");
    const [[dr, cr]] = linesWith(paper, ["Dr ₹", "Cr ₹"]);
    const amounts = readPaper(paper).said.filter((one) => one.words === "2,400.00");
    // Cash got the money: Dr on its line. Then "From" the bank: Cr on the line below. Then both totals.
    expect(amounts.slice(0, 2).map((one) => Math.round(one.to))).toEqual([Math.round(dr.to), Math.round(cr.to)]);
    expect(amounts[0].base).toBeLessThan(amounts[1].base);
  });

  it("in the letter to a party", () => {
    const letter: Letter = { opening: 500, dr: 70, cr: 30, closing: 540, lines: [{ date: new Date(2026, 5, 1), text: "Bill", dr: 70, cr: 0, balance: 570 }, { date: new Date(2026, 6, 1), text: "Paid", dr: 0, cr: 30, balance: 540 }] };
    const paper = letterPaper({ letter, kind: "account", company: "Asha Sharma", party: "Ravi Traders", from: new Date(2026, 3, 1), asOn: new Date(2026, 11, 28), entries: true });
    inOrder(paper, "Particulars", "Dr ₹", "Cr ₹", "Balance ₹");
    const [[dr, cr]] = linesWith(paper, ["Dr ₹", "Cr ₹"]);
    expect(linesWith(paper, ["Bill", "70.00"])[0][1].to).toBeCloseTo(dr.to, 1);
    expect(linesWith(paper, ["Paid", "30.00"])[0][1].to).toBeCloseTo(cr.to, 1);
    inOrder(paper, "Closing balance", "70.00", "30.00");
  });
});

describe("Debit left and Credit right in Excel", () => {
  const sheets = (config: Partial<ReportConfig>) => fillWorkbook(new ExcelJS.Workbook(), fy, { ...nothing, bookIds: all, ...config });
  const cells = (sheet: ExcelJS.Worksheet, row: number) => Array.from({ length: 12 }, (_, at) => sheet.getRow(row).getCell(at + 1).value);
  const rows = (sheet: ExcelJS.Worksheet) => Array.from({ length: sheet.rowCount }, (_, at) => cells(sheet, at + 1));
  /** What stands under a heading in the row that begins with, or has, this word. */
  const under = (sheet: ExcelJS.Worksheet, heading: string, word: string) => {
    const table = rows(sheet);
    const head = table.find((row) => row.includes(heading))!;
    return table.find((row, at) => at > table.indexOf(head) && row.includes(word))![head.indexOf(heading)];
  };
  const drFirst = (sheet: ExcelJS.Worksheet, dr = "Debit", cr = "Credit") => {
    const heads = rows(sheet).filter((row) => row.includes(cr) || row.includes(dr));
    expect(heads.length, sheet.name).toBeGreaterThan(0);
    heads.forEach((row) => {
      expect(row.indexOf(dr), sheet.name).toBeGreaterThan(-1);
      expect(row.indexOf(dr), sheet.name).toBeLessThan(row.indexOf(cr));
    });
  };

  it("in the statements, the groups, the trial balance and the entries", () => {
    const book = sheets({ statements: true, summaries: true, entries: true, transfers: true });
    const capital = book.getWorksheet("Capital Account")!;
    drFirst(capital, "Dr · Drawings & losses", "Cr · Capital & income");
    expect(rows(capital).find((row) => row[2] === "Fees")![3]).toBe(9000);
    expect(rows(book.getWorksheet("Balance Sheet")!)[3].slice(0, 4)).toEqual(["Liabilities", "Amount", "Assets", "Amount"]);

    const groups = book.getWorksheet("Group totals")!;
    drFirst(groups);
    expect([under(groups, "Debit", "Refund"), under(groups, "Credit", "Refund")]).toEqual([null, 130]);
    expect([under(groups, "Debit", "Tea"), under(groups, "Credit", "Tea")]).toEqual([210, null]);

    const trial = book.getWorksheet("Trial Balance")!;
    drFirst(trial);
    expect([under(trial, "Debit", "Bank"), under(trial, "Credit", "Bank")]).toEqual([6390, null]);
    expect([under(trial, "Debit", "Fees"), under(trial, "Credit", "Fees")]).toEqual([null, 9000]);

    const entries = book.getWorksheet("Book statements")!;
    drFirst(entries);
    expect([under(entries, "Debit", "Tea"), under(entries, "Credit", "Tea")]).toEqual([null, 210]);

    const moved = book.getWorksheet("Account to account")!;
    drFirst(moved, "Dr", "Cr");
    expect([under(moved, "Dr", "Cash Dr"), under(moved, "Cr", "Cash Dr")]).toEqual([2400, null]);
    expect([under(moved, "Dr", "   From Bank"), under(moved, "Cr", "   From Bank")]).toEqual([null, 2400]);
    expect(rows(moved).pop()!.slice(0, 6)).toEqual(["Net balance", "", "", "", null, 0]);
  });

  it("in the summaries, with the entries under their heads and without", () => {
    const plain = sheets({ bookSummary: { separate: true, combined: true } });
    drFirst(plain.getWorksheet("Book summaries")!, "Dr", "Cr");
    const one = plain.getWorksheet("Accounts combined")!;
    drFirst(one, "Dr", "Cr");
    drFirst(one);
    expect(rows(one).some((row) => row[1] === "Office" && row[3] === 130 && row[4] === "Office" && row[6] === 210)).toBe(true);
    // Dr and Cr stand beside each other, between what was there and what is left.
    expect(rows(one).find((row) => row.includes("Credit"))!.slice(0, 5)).toEqual(["Book", "Opening", "Debit", "Credit", "Closing"]);
    expect([under(one, "Debit", "Bank"), under(one, "Credit", "Bank")]).toEqual([9000, 2610]);

    const nested = sheets({ bookSummary: { separate: false, combined: true, nested: true } }).getWorksheet("Accounts combined")!;
    drFirst(nested);
    expect([under(nested, "Debit", "Bank"), under(nested, "Credit", "Bank")]).toEqual([9000, 2610]);
    const first = rows(nested).map((row) => row[0]);
    expect(first.indexOf("Dr side")).toBeGreaterThan(-1);
    expect(first.indexOf("Dr side")).toBeLessThan(first.indexOf("Cr side"));
  });
});

describe("the template to fill in", () => {
  it("has DR before CR, as a khaata and the statement of a bank", () => {
    expect(TRANSACTION_IMPORT_HEADERS).toEqual(["Date", "Book", "Particular", "DR", "CR", "Link Book"]);
    expect(ACCOUNT_TRANSACTION_IMPORT_HEADERS).toEqual(["Date", "Particular", "DR", "CR", "Link Book"]);
  });
});

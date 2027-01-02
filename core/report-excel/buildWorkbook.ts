import { fireDate } from "@/schema-utils";
import type { Workbook, Worksheet } from "exceljs";
import type { Company } from "../company/_schema";
import type { FY } from "../fy/_schema";
import {
  BALANCE_SHEET_GROUP_ID,
  CAPITAL_ACCOUNT_GROUP_ID,
  statementWatch,
} from "../group/_schema";
import { transfersOf } from "../book/accountTransfers";
import { bookSummarySides, combinedParts, combinedSummary, entryWords, groupFinder } from "../report-pdf/bookSummary";
import type { ReportConfig } from "../report-pdf/config";
import { Line, StatementItem, statementSides } from "../report-pdf/statementLines";
import { BookKind, drCr, kindOfRecord } from "../utils/drcr";
import { alphabetical } from "../utils/sortOrder";
import type { Book, BookEntry } from "../voucher/_schema";

type FullFY = FY & { company: Company };

const MONEY = '#,##,##0.00;[Red]-#,##,##0.00';
const DATE = "dd-mmm-yyyy";
const GREY = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4F5" } } as const;

/** Excel stores dates without a time zone; keep the calendar day as it is here. */
export function excelDate(value: Date): Date {
  const date = fireDate(value);
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

const paise = (value: number) => Math.round(value * 100) / 100;

/** Excel allows 31 characters and no []:*?/\ in a sheet name. */
export function sheetName(name: string, used: Set<string>): string {
  const base = name.replace(/[[\]:*?/\\]/g, " ").replace(/^'+|'+$/g, "").replace(/\s+/g, " ").trim().slice(0, 31) || "Sheet";
  let next = base;
  for (let n = 2; used.has(next.toLowerCase()); n += 1) {
    const tail = ` ${n}`;
    next = base.slice(0, 31 - tail.length) + tail;
  }
  used.add(next.toLowerCase());
  return next;
}

/** Company, year and title on top, then the headings of the table. */
function startSheet(
  sheet: Worksheet,
  fy: FullFY,
  title: string,
  columns: { head: string; width: number; money?: boolean; date?: boolean }[]
) {
  columns.forEach((column, index) => {
    const col = sheet.getColumn(index + 1);
    col.width = column.width;
    if (column.money) col.numFmt = MONEY;
    if (column.date) col.numFmt = DATE;
  });
  sheet.addRow([fy.company.name]).font = { bold: true, size: 14 };
  sheet.addRow([`${title} · FY ${fy.name}`]).font = { color: { argb: "FF71717A" } };
  sheet.addRow([]);
  const head = sheet.addRow(columns.map((column) => column.head));
  columns.forEach((column, index) => {
    const cell = head.getCell(index + 1);
    cell.font = { bold: true };
    cell.fill = GREY;
    cell.alignment = { horizontal: column.money ? "right" : "left" };
  });
  sheet.views = [{ state: "frozen", ySplit: 4 }];
  sheet.pageSetup = { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
}

function addStatement(
  workbook: Workbook,
  fy: FullFY,
  used: Set<string>,
  options: {
    title: string;
    watch: StatementItem[];
    extra?: Line[];
    left: string;
    right: string;
    crForwardLabel: string;
    drForwardLabel: string;
  }
) {
  const sheet = workbook.addWorksheet(sheetName(options.title, used));
  startSheet(sheet, fy, options.title, [
    { head: options.left, width: 38 },
    { head: "Amount", width: 18, money: true },
    { head: options.right, width: 38 },
    { head: "Amount", width: 18, money: true },
  ]);
  const sides = statementSides(options.watch, options);
  for (let i = 0; i < sides.rows; i += 1) {
    const left = sides.left[i];
    const right = sides.right[i];
    const row = sheet.addRow([
      left?.name ?? "",
      left ? paise(Math.abs(left.balance)) : null,
      right?.name ?? "",
      right ? paise(Math.abs(right.balance)) : null,
    ]);
    if (left?.bold) [1, 2].forEach((at) => (row.getCell(at).font = { bold: true }));
    if (right?.bold) [3, 4].forEach((at) => (row.getCell(at).font = { bold: true }));
  }
  sheet.addRow(["Total", paise(sides.leftTotal), "Total", paise(sides.rightTotal)]).font = { bold: true };
}

/** Debit and Credit columns for a signed balance, the Indian way. */
function drCrColumns(value: number, kind: BookKind): [number | null, number | null] {
  if (!paise(value)) return [null, null];
  return drCr(value, kind) === "Dr" ? [paise(Math.abs(value)), null] : [null, paise(Math.abs(value))];
}

/** Only summaries: books of one kind as one, then each book, Dr left and Cr right. */
function addBookSummaries(
  workbook: Workbook,
  fy: FullFY,
  used: Set<string>,
  want: { separate: boolean; combined: boolean; nested?: boolean },
  accounts: Book[],
  ledgers: Book[]
) {
  const names = new Map([...fy.accounts, ...fy.ledgers].map((book) => [book.id, book.name]));
  const groupOf = groupFinder([...fy.accounts, ...fy.ledgers], fy.groups);
  type Sides = { left: Line[]; right: Line[]; leftTotal: number; rightTotal: number };
  const addSides = (sheet: Worksheet, book: string, sides: Sides) => {
    for (let i = 0; i < Math.max(sides.left.length, sides.right.length); i += 1) {
      const left = sides.left[i];
      const right = sides.right[i];
      // A group's total has a column of its own, so a sum of the amounts does not count it twice.
      const cells = (line?: Line) => [line?.name ?? "", line && line.level !== "group" ? paise(line.balance) : null, line?.level === "group" ? paise(line.balance) : null];
      const row = sheet.addRow([book, ...cells(left), ...cells(right)]);
      [left, right].forEach((line, side) => {
        const at = 2 + side * 3;
        if (line?.level === "item") row.getCell(at).alignment = { indent: 1 };
        if (line?.level !== "group") return;
        [at, at + 1, at + 2].forEach((cell) => {
          row.getCell(cell).font = { bold: true };
          row.getCell(cell).fill = GREY;
        });
      });
    }
    sheet.addRow([book, "Total", paise(sides.leftTotal), null, "Total", paise(sides.rightTotal), null]).font = { bold: true };
  };
  /** One list, as in the PDF: each head with its total, under it its entries, their amounts one column in. */
  const addHeads = (sheet: Worksheet, label: string, lines: Line[], sum: number) => {
    if (!lines.length) return;
    sheet.addRow([label]).font = { bold: true, size: 12 };
    lines.forEach((line) => {
      if (line.level === "group") {
        sheet.addRow([line.name, null, null, null, null, paise(line.balance)]).font = { bold: true, size: 12 };
        return;
      }
      const head = sheet.addRow([line.name, null, null, null, paise(line.balance)]);
      for (let at = 1; at <= 5; at += 1) {
        head.getCell(at).font = { bold: true };
        head.getCell(at).fill = GREY;
      }
      line.entries?.forEach((entry) => {
        const row = sheet.addRow([excelDate(entry.date), entryWords(entry), entry.narration, paise(entry.amount)]);
        // Excel can fold these away with the - beside the head.
        row.outlineLevel = 1;
        row.getCell(1).alignment = { horizontal: "right" };
      });
    });
    sheet.addRow(["Total", null, null, null, paise(sum)]).font = { bold: true };
    sheet.addRow([]);
  };
  /** What each of the books brought to the whole, its name in the given column. */
  const addBooks = (sheet: Worksheet, from: number, rows: { name: string; opening: number; dr: number; cr: number; closing: number }[], balance: (value: number) => string) => {
    const add = (values: (string | number | null)[]) => {
      const row = sheet.addRow([...Array<string>(from - 1).fill(""), ...values]);
      // Under the two sides above it a column can be one of names: these are figures, whatever stands above them.
      for (let at = from + 1; at < from + values.length; at += 1) {
        row.getCell(at).alignment = { horizontal: "right" };
        row.getCell(at).numFmt = MONEY;
      }
      return row;
    };
    add(["Book", "Opening", "Debit", "Credit", "Closing"]).font = { bold: true };
    rows.forEach((row) => add([row.name, balance(row.opening), row.dr || null, row.cr || null, balance(row.closing)]));
  };
  const nestedColumns = [
    { head: "Date", width: 13, date: true },
    { head: "Entry", width: 46 },
    { head: "Narration", width: 36 },
    { head: "Amount", width: 16, money: true },
    { head: "Total", width: 18, money: true },
    { head: "Group total", width: 20, money: true },
  ];
  const columns = [
    { head: "Book", width: 30 },
    { head: "Dr", width: 36 },
    { head: "Amount", width: 18, money: true },
    { head: "Group total", width: 18, money: true },
    { head: "Cr", width: 36 },
    { head: "Amount", width: 18, money: true },
    { head: "Group total", width: 18, money: true },
  ];

  if (want.combined) {
    combinedParts(accounts, ledgers).forEach((part) => {
      const sheet = workbook.addWorksheet(sheetName(part.title, used));
      const all = combinedSummary(part.books, part.kind, names, want.nested, groupOf);
      const balance = (value: number) => (value ? `${paise(Math.abs(value)).toLocaleString("en-IN", { minimumFractionDigits: 2 })} ${drCr(value, part.kind)}` : "");
      const rows = [...all.rows, { name: "Total", ...all.total }];
      if (want.nested) {
        startSheet(sheet, fy, part.title, nestedColumns);
        // The head stands above its entries, not below.
        sheet.properties.outlineProperties = { summaryBelow: false, summaryRight: false };
        addHeads(sheet, "Dr side", all.left, all.leftTotal);
        addHeads(sheet, "Cr side", all.right, all.rightTotal);
        if (all.transfers) sheet.addRow(["", "Between these books (left out above)", "", all.transfers]);
        addBooks(sheet, 2, rows, balance);
      } else {
        startSheet(sheet, fy, part.title, columns);
        addSides(sheet, `${part.books.length} books as one`, all);
        if (all.transfers) sheet.addRow(["", "Between these books (left out above)", all.transfers]);
        sheet.addRow([]);
        addBooks(sheet, 1, rows, balance);
      }
      sheet.lastRow!.font = { bold: true };
    });
  }
  if (want.separate) {
    const sheet = workbook.addWorksheet(sheetName("Book summaries", used));
    startSheet(sheet, fy, "Book summaries", columns);
    [...accounts, ...ledgers]
      .filter((book) => book.transactions?.length || paise(book.balance || 0))
      .forEach((book) => addSides(sheet, book.name, bookSummarySides(book, names, groupOf)));
    sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(4, sheet.rowCount), column: 7 } };
  }
}

/** The same report as the PDF, as Excel sheets the CA can filter and total. */
export function fillWorkbook(workbook: Workbook, fy: FullFY, config: ReportConfig) {
  const used = new Set<string>();
  const books = [...fy.accounts, ...fy.ledgers] as Book[];
  const bookById = new Map(books.map((book) => [book.id, book]));
  const groupById = new Map(fy.groups.map((group) => [group.id, group]));
  const groupName = (book: Book) => groupById.get(book.group)?.name ?? "";
  const chosen = new Set(config.bookIds);
  const ledgers = alphabetical(fy.ledgers.filter((book) => chosen.has(book.id))) as Book[];
  const accounts = alphabetical(fy.accounts.filter((book) => chosen.has(book.id))) as Book[];
  const printed = [...accounts, ...ledgers];

  if (config.statements) {
    addStatement(workbook, fy, used, {
      title: "Balance Sheet",
      watch: statementWatch(fy.groups, BALANCE_SHEET_GROUP_ID) as StatementItem[],
      extra: [{ name: "Capital A/c", balance: -fy.capitalCarryFoward, bold: true }],
      left: "Liabilities",
      right: "Assets",
      crForwardLabel: "Surplus",
      drForwardLabel: "Short",
    });
    addStatement(workbook, fy, used, {
      title: "Capital Account",
      watch: statementWatch(fy.groups, CAPITAL_ACCOUNT_GROUP_ID) as StatementItem[],
      extra: [{ name: "Opening capital", balance: fy.capitalBackForward, bold: true }],
      left: "Dr · Drawings & losses",
      right: "Cr · Capital & income",
      crForwardLabel: "Trf. to Balance Sheet",
      drForwardLabel: "Trf. to Balance Sheet (deficit)",
    });
  }

  if (config.summaries) {
    const sheet = workbook.addWorksheet(sheetName("Group totals", used));
    startSheet(sheet, fy, "Group totals", [
      { head: "Group", width: 32 },
      { head: "Book", width: 36 },
      { head: "Debit", width: 18, money: true },
      { head: "Credit", width: 18, money: true },
    ]);
    alphabetical(fy.groups.filter((group) => group.summarize)).forEach((group) => {
      const kind: BookKind = group.type === "Account" ? "account" : "ledger";
      sheet.addRow([group.name, "Total", ...drCrColumns(group.balance, kind)]).font = { bold: true };
      const inside = (group.watch ?? [])
        .map((item) => (item.recordType === "group" ? groupById.get(item.id) : bookById.get(item.id)))
        .filter((item): item is NonNullable<typeof item> => !!item);
      inside.forEach((item) => sheet.addRow([group.name, item.name, ...drCrColumns(item.balance, kind)]));
    });
  }

  if (config.bookSummary) {
    addBookSummaries(workbook, fy, used, config.bookSummary, accounts, ledgers);
  } else if (printed.length > 1) {
    const sheet = workbook.addWorksheet(sheetName("Trial Balance", used));
    startSheet(sheet, fy, "Trial Balance", [
      { head: "Book", width: 38 },
      { head: "Group", width: 28 },
      { head: "Type", width: 12 },
      { head: "Debit", width: 18, money: true },
      { head: "Credit", width: 18, money: true },
    ]);
    let dr = 0;
    let cr = 0;
    const add = (name: string, group: string, type: string, balance: number, kind: BookKind) => {
      const [debit, credit] = drCrColumns(balance, kind);
      dr += debit ?? 0;
      cr += credit ?? 0;
      sheet.addRow([name, group, type, debit, credit]);
    };
    // Every book in the list: the opening capital is what makes both sides agree.
    if (printed.length === books.length) {
      add("Opening capital", "", "Capital", fy.capitalBackForward, "ledger");
    }
    printed.forEach((book) => {
      const kind = kindOfRecord(book.recordType);
      add(book.name, groupName(book), kind === "account" ? "Account" : "Ledger", book.balance, kind);
    });
    const last = sheet.rowCount;
    sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: 5 } };
    sheet.addRow(["Total", "", "", paise(dr), paise(cr)]).font = { bold: true };
  }

  if (config.entries && printed.length) {
    const single = printed.length === 1;
    const title = single ? printed[0].name : "Book statements";
    const sheet = workbook.addWorksheet(sheetName(title, used));
    startSheet(sheet, fy, title, [
      { head: "Book", width: 30 },
      { head: "Date", width: 13, date: true },
      { head: "No.", width: 7 },
      { head: "Linked book", width: 30 },
      { head: "Narration", width: 40 },
      { head: "Cheque / UPI ref", width: 16 },
      { head: "Debit", width: 16, money: true },
      { head: "Credit", width: 16, money: true },
      { head: "Balance", width: 17, money: true },
      { head: "Dr/Cr", width: 8 },
    ]);
    printed.forEach((book) => {
      const kind = kindOfRecord(book.recordType);
      (book.transactions as BookEntry[]).forEach((entry) => {
        const other = entry.primaryBook === book.id ? entry.secondaryBook : entry.primaryBook;
        const [debit, credit] = drCrColumns(entry.type === "CR" ? entry.amount : -entry.amount, kind);
        sheet.addRow([
          book.name,
          excelDate(entry.date),
          entry.serial,
          (other && other !== book.id && bookById.get(other)?.name) ||
            (entry.transacionCategory === "simple" ? "" : "Capital A/c"),
          entry.particular ?? "",
          entry.reference ?? "",
          debit,
          credit,
          paise(Math.abs(entry.nextBalance)),
          drCr(entry.nextBalance, kind),
        ]);
      });
    });
    sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(4, sheet.rowCount), column: 10 } };
  }

  const transfers = config.transfers ? transfersOf(accounts) : [];
  if (transfers.length) {
    const sheet = workbook.addWorksheet(sheetName("Account to account", used));
    startSheet(sheet, fy, "Account to account", [
      { head: "Date", width: 13, date: true },
      { head: "No.", width: 7 },
      { head: "Particulars", width: 36 },
      { head: "Narration", width: 40 },
      { head: "Dr", width: 18, money: true },
      { head: "Cr", width: 18, money: true },
    ]);
    // Two rows each, like a journal: the account debited, then "From" the one credited.
    transfers.forEach((t, index) => {
      sheet.addRow([excelDate(t.date), index + 1, (bookById.get(t.to)?.name ?? "") + " Dr", t.narration, paise(t.amount)]);
      sheet.addRow([excelDate(t.date), index + 1, "   From " + (bookById.get(t.from)?.name ?? ""), t.narration, null, paise(t.amount)]);
    });
    sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: sheet.rowCount, column: 6 } };
    const moved = paise(transfers.reduce((sum, t) => sum + t.amount, 0));
    sheet.addRow(["Total", "", "", "", moved, moved]).font = { bold: true };
    sheet.addRow(["Net balance", "", "", "", null, 0]).font = { bold: true };
  }

  if (!workbook.worksheets.length) {
    const book = printed[0];
    const sheet = workbook.addWorksheet(sheetName(book?.name ?? "Report", used));
    startSheet(sheet, fy, config.title, [
      { head: "Book", width: 38 },
      { head: "Debit", width: 18, money: true },
      { head: "Credit", width: 18, money: true },
    ]);
    if (book) {
      sheet.addRow([book.name, ...drCrColumns(book.balance, kindOfRecord(book.recordType))]);
    }
  }
  return workbook;
}

export async function reportExcelBlob(fy: FullFY, config: ReportConfig): Promise<Blob> {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "RNG Books";
  fillWorkbook(workbook, fy, config);
  return new Blob([await workbook.xlsx.writeBuffer()], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

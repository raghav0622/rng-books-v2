"use client";

import { fireDate, isWithinDays } from "@/schema-utils";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import type ExcelJS from "exceljs";
import { parseBankDate } from "../bank/parseStatement";
import { BookType } from "./_schema";

dayjs.extend(customParseFormat);

/** Every entry is between Book and Link Book. New books are not made from the file. */
export const TRANSACTION_IMPORT_HEADERS = [
  "Date",
  "Book",
  "Particular",
  "DR",
  "CR",
  "Link Book",
] as const;

/** Import on one book: each row is posted on it. */
export const ACCOUNT_TRANSACTION_IMPORT_HEADERS = [
  "Date",
  "Particular",
  "DR",
  "CR",
  "Link Book",
] as const;

export type FixedImportBook = {
  name: string;
  recordType: BookType;
};

export type TransactionImportRow = {
  rowNumber: number;
  date: Date;
  bookName: string;
  /** Only from older templates that had a Book Type column. */
  bookType?: BookType;
  bookGroupName?: string;
  linkBookName: string;
  linkBookType?: BookType;
  linkGroupName?: string;
  type: "CR" | "DR";
  amount: number;
  particular?: string;
};

export type TransactionImportIssue = {
  rowNumber: number;
  message: string;
};

export type ExistingBookOption = {
  id: string;
  name: string;
  recordType: BookType;
  /** Shown beside the name in the template's Books sheet. */
  groupName?: string;
};

export type ImportGroupOption = {
  name: string;
  type: "Account" | "Ledger";
};

const sameName = (left: string, right: string) =>
  left.trim().toLowerCase() === right.trim().toLowerCase();

/** The book a name in the file means: found, not in the books yet, or two books share the name. */
export function findImportBook<T extends ExistingBookOption>(
  name: string,
  type: BookType | undefined,
  books: T[]
): { book: T } | { missing: true } | { ambiguous: true } {
  const matches = books.filter(
    (book) => sameName(book.name, name) && (!type || book.recordType === type)
  );
  if (matches.length === 1) return { book: matches[0] };
  if (matches.length > 1) return { ambiguous: true };
  return { missing: true };
}

export type MissingImportBook = {
  name: string;
  /** A type given by an older template, else unknown. */
  type?: BookType;
  /** A group name given by an older template. */
  groupName?: string;
  rows: number[];
};

/** Names in the file that are not books yet, once each, in the order they appear. */
export function missingImportBooks(
  rows: TransactionImportRow[],
  books: ExistingBookOption[],
  fixedBook?: FixedImportBook
): MissingImportBook[] {
  const out = new Map<string, MissingImportBook>();
  const note = (name: string, type: BookType | undefined, groupName: string | undefined, row: number) => {
    if (fixedBook && sameName(name, fixedBook.name)) return;
    if (!("missing" in findImportBook(name, type, books))) return;
    const key = name.trim().toLowerCase();
    const item = out.get(key) ?? { name: name.trim(), type, groupName, rows: [] };
    item.type ??= type;
    item.groupName ??= groupName;
    if (!item.rows.includes(row)) item.rows.push(row);
    out.set(key, item);
  };
  rows.forEach((row) => {
    if (!fixedBook) note(row.bookName, row.bookType, row.bookGroupName, row.rowNumber);
    note(row.linkBookName, row.linkBookType, row.linkGroupName, row.rowNumber);
  });
  return Array.from(out.values());
}

/** What an import comes to, to compare with the file before it is saved. */
export function importSummary(rows: Pick<TransactionImportRow, "date" | "type" | "amount">[]) {
  const sum = (type: "CR" | "DR") => Math.round(rows.reduce((all, row) => (row.type === type ? all + row.amount * 100 : all), 0)) / 100;
  const days = rows.map((row) => row.date.getTime()).sort((a, b) => a - b);
  return { from: new Date(days[0]), to: new Date(days[days.length - 1]), dr: sum("DR"), cr: sum("CR") };
}

function cellText(value: ExcelJS.CellValue | undefined): string {
  if (value == null) {
    return "";
  }
  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim();
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (value instanceof Date) {
    return dayjs(value).format("YYYY-MM-DD");
  }
  if (typeof value === "object") {
    if ("text" in value && typeof value.text === "string") {
      return value.text.trim();
    }
    if ("result" in value && value.result != null) {
      return cellText(value.result as ExcelJS.CellValue);
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("").trim();
    }
  }
  return String(value).trim();
}

export function matchBookType(raw: string): BookType | null {
  const needle = raw.trim().toLowerCase().replace(/[_-]+/g, " ");
  if (!needle) {
    return null;
  }
  if (
    needle === "account" ||
    needle === "account book" ||
    needle === "account-book" ||
    needle === "accounts"
  ) {
    return "account-book";
  }
  if (
    needle === "ledger" ||
    needle === "ledger book" ||
    needle === "ledger-book" ||
    needle === "ledgers"
  ) {
    return "ledger-book";
  }
  return null;
}

function matchEntryType(raw: string): "CR" | "DR" | null {
  const needle = raw.trim().toLowerCase();
  if (needle === "cr" || needle === "credit") {
    return "CR";
  }
  if (needle === "dr" || needle === "debit") {
    return "DR";
  }
  return null;
}

function parsePositiveAmount(raw: string): number | null {
  // Excel sums can come as 474.91999999999996: keep paise only.
  const amount = Math.round(Number(raw.replace(/,/g, "")) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }
  return amount;
}

/** CR/DR columns win when either cell has a value. Blank CR and DR fall back to Type + Amount. */
export function resolveImportAmount(input: {
  crRaw: string;
  drRaw: string;
  typeRaw: string;
  amountRaw: string;
  hasCrDr: boolean;
  hasLegacy: boolean;
}): { type: "CR" | "DR"; amount: number } | { message: string } {
  // Files from other programs have 0 in the column that is not used.
  const isZero = (raw: string) => raw !== "" && Number(raw.replace(/,/g, "")) === 0;
  const crFilled = input.crRaw !== "" && !(isZero(input.crRaw) && input.drRaw !== "" && !isZero(input.drRaw));
  const drFilled = input.drRaw !== "" && !(isZero(input.drRaw) && input.crRaw !== "" && !isZero(input.crRaw));
  const useCrDr = input.hasCrDr && (crFilled || drFilled || !input.hasLegacy);

  if (useCrDr) {
    if (crFilled && drFilled) {
      return { message: "Put the amount in CR or DR, not both." };
    }
    if (!crFilled && !drFilled) {
      return { message: "Put the amount in CR or DR." };
    }
    const side = crFilled ? "CR" : "DR";
    const amount = parsePositiveAmount(crFilled ? input.crRaw : input.drRaw);
    if (amount == null) {
      return { message: `${side} must be a number greater than zero.` };
    }
    return { type: side, amount };
  }

  const type = matchEntryType(input.typeRaw);
  if (!type) {
    return { message: `Type must be CR or DR. Got "${input.typeRaw}".` };
  }
  const amount = parsePositiveAmount(input.amountRaw);
  if (amount == null) {
    return { message: "Amount must be a number greater than zero." };
  }
  return { type, amount };
}

/** The day, in Indian order. A browser alone reads 05/04/2026 as 4 May. */
function parseOpenDate(raw: string): Date | null {
  if (!raw) {
    return null;
  }
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    const parsed = dayjs("1899-12-30").add(Math.floor(serial), "day");
    return parsed.isValid() ? parsed.toDate() : null;
  }
  const known = parseBankDate(raw);
  if (known) {
    return known;
  }
  // Only figures and no year in front: which is the month would be a guess.
  if (!/[a-z]/i.test(raw) && !/^\d{4}/.test(raw)) {
    return null;
  }
  const parsed = dayjs(raw).startOf("day");
  return parsed.isValid() ? parsed.toDate() : null;
}

const TEMPLATE_ROWS = 1000;

/** 900 kB, and every page loads this file: fetched only when a file is read or made. */
async function newWorkbook() {
  const library = await import("exceljs").catch(() => {
    throw new Error("The part of the app that reads Excel did not load. Check the connection, then reload the page.");
  });
  return new library.default.Workbook();
}

/** Builds the template: Transactions with a book dropdown, Books, Instructions. */
export async function buildTransactionImportTemplate(
  fyStart: Date,
  books: ExistingBookOption[],
  fixedBook?: FixedImportBook
) {
  const workbook = await newWorkbook();
  workbook.creator = "RNG Books";

  const sheet = workbook.addWorksheet("Transactions", { views: [{ state: "frozen", ySplit: 1 }] });
  const headers = fixedBook ? ACCOUNT_TRANSACTION_IMPORT_HEADERS : TRANSACTION_IMPORT_HEADERS;
  sheet.columns = headers.map((header) => ({
    header,
    key: header,
    width: header === "Particular" ? 34 : header.includes("Book") ? 30 : header === "Date" ? 12 : 14,
  }));
  const head = sheet.getRow(1);
  head.font = { bold: true };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4F5" } };

  // Every book of the year except the one the import is for, A to Z.
  const listed = [...books]
    .filter((book) => !fixedBook || !sameName(book.name, fixedBook.name))
    .sort((left, right) => left.name.localeCompare(right.name));

  const list = workbook.addWorksheet("Books");
  list.columns = [
    { header: "Name", key: "name", width: 34 },
    { header: "Kind", key: "kind", width: 12 },
    { header: "Group", key: "group", width: 26 },
  ];
  list.getRow(1).font = { bold: true };
  listed.forEach((book) =>
    list.addRow({
      name: book.name,
      kind: book.recordType === "account-book" ? "Account" : "Ledger",
      group: book.groupName ?? "",
    })
  );

  const sampleDate = dayjs(fyStart).format("DD-MM-YY");
  const firstAccount = listed.find((book) => book.recordType === "account-book")?.name ?? "";
  const firstLedger = listed.find((book) => book.recordType === "ledger-book")?.name ?? "";
  const sample = fixedBook
    ? { Date: sampleDate, "Link Book": firstLedger || firstAccount, CR: 1000, DR: "", Particular: "Sample row: delete before import" }
    : { Date: sampleDate, Book: firstAccount, "Link Book": firstLedger, CR: 1000, DR: "", Particular: "Sample row: delete before import" };
  // Excel 2021 and older complete a typed name only from the cells right above it, not from the
  // dropdown. So every name also sits in a hidden row between the headings and the first entry.
  listed.forEach((book) => {
    sheet.addRow(fixedBook ? { "Link Book": book.name } : { Book: book.name, "Link Book": book.name }).hidden = true;
  });
  const firstRow = listed.length + 2;
  sheet.addRow(sample);
  sheet.getRow(firstRow).font = { italic: true, color: { argb: "FF71717A" } };

  // Found by heading, so the rules follow a column wherever it sits.
  const lettersOf = (...names: string[]) =>
    headers.flatMap((header, index) => (names.includes(header) ? [sheet.getColumn(index + 1).letter] : []));
  const bookCols = lettersOf("Book", "Link Book");
  const amountCols = lettersOf("DR", "CR");
  const listEnd = Math.max(listed.length + 1, 2);
  for (let row = firstRow; row < firstRow + TEMPLATE_ROWS; row += 1) {
    bookCols.forEach((column) => {
      sheet.getCell(`${column}${row}`).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [`Books!$A$2:$A$${listEnd}`],
        showErrorMessage: true,
        // A new name is allowed: the app asks for its group before importing.
        errorStyle: "warning",
        errorTitle: "Not in your books",
        error: "This name is not a book yet. Keep it and the app will ask if it is an account or a ledger.",
      };
    });
    amountCols.forEach((column) => {
      sheet.getCell(`${column}${row}`).dataValidation = {
        type: "decimal",
        operator: "greaterThan",
        allowBlank: true,
        formulae: [0],
        showErrorMessage: true,
        errorTitle: "Amount",
        error: "Write an amount greater than zero.",
      };
      sheet.getCell(`${column}${row}`).numFmt = "#,##,##0.00";
    });
  }

  const help = workbook.addWorksheet("Instructions");
  help.columns = [{ header: "How to fill", key: "line", width: 110 }];
  help.getRow(1).font = { bold: true };
  const lines = [
    fixedBook
      ? `Every row is posted on "${fixedBook.name}". Link Book is the other side of the entry.`
      : "Every row is one entry between Book and Link Book.",
    `${fixedBook ? "Link Book" : "Book and Link Book"}: type the first letters and Excel completes the name, or pick it from the dropdown. Fill from the top without leaving a gap: below an empty cell Excel stops completing names.`,
    "The rows hidden under the headings hold the names for this. Leave them there: they are not imported. The Books sheet lists every book of this year with its group.",
    `Write the amount in DR or in CR and leave the other blank. DR takes away from ${fixedBook ? fixedBook.name : "the Book"}, CR adds to it.`,
    "Date: DD-MM-YY, inside the financial year.",
    "Delete the grey sample row before importing.",
    "A name that is not a book yet: the app lists it after you choose the file, you say Account or Ledger, and it is created before the entries. Set its real group later in the app.",
  ];
  lines.forEach((line) => help.addRow({ line }));

  return workbook;
}

export async function downloadTransactionImportTemplate(
  fyStart: Date,
  books: ExistingBookOption[],
  fixedBook?: FixedImportBook
) {
  const workbook = await buildTransactionImportTemplate(fyStart, books, fixedBook);
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  const fileSlug = (fixedBook?.name || "transactions")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  anchor.download = fixedBook
    ? `rng-books-${fileSlug}-import.xlsx`
    : "rng-books-transactions-import.xlsx";
  anchor.click();
  URL.revokeObjectURL(url);
}

export function parseTransactionImportWorkbook(
  workbook: ExcelJS.Workbook,
  fyStart: Date,
  fyEnd: Date,
  fixedBook?: FixedImportBook
): { rows: TransactionImportRow[]; issues: TransactionImportIssue[] } {
  const sheet =
    workbook.getWorksheet("Transactions") ||
    workbook.worksheets.find(
      (item) =>
        ![
          "instructions",
          "book types",
          "entry types",
          "existing books",
          "books",
          "groups",
          "missing actions",
        ].includes(
          item.name.toLowerCase()
        )
    ) ||
    workbook.worksheets[0];

  if (!sheet) {
    return {
      rows: [],
      issues: [{ rowNumber: 0, message: "No worksheet found in the file." }],
    };
  }

  const headerRow = sheet.getRow(1);
  const headerMap = new Map<string, number>();
  headerRow.eachCell((cell, col) => {
    headerMap.set(cellText(cell.value).toLowerCase(), col);
  });

  const hasCrDr = headerMap.has("cr") && headerMap.has("dr");
  const hasLegacy = headerMap.has("type") && headerMap.has("amount");
  const postedOnThisBook = Boolean(fixedBook) && !headerMap.has("book");
  const required = postedOnThisBook
    ? (["Date", "Link Book"] as const)
    : (["Date", "Book", "Link Book"] as const);
  const missing: string[] = required.filter(
    (header) => !headerMap.has(header.toLowerCase())
  );
  if (!hasCrDr && !hasLegacy) {
    const legacyStarted =
      (headerMap.has("type") || headerMap.has("amount")) &&
      !headerMap.has("cr") &&
      !headerMap.has("dr");
    if (legacyStarted) {
      if (!headerMap.has("type")) {
        missing.push("Type");
      }
      if (!headerMap.has("amount")) {
        missing.push("Amount");
      }
    } else {
      if (!headerMap.has("cr")) {
        missing.push("CR");
      }
      if (!headerMap.has("dr")) {
        missing.push("DR");
      }
    }
  }
  if (missing.length) {
    return {
      rows: [],
      issues: [
        {
          rowNumber: 1,
          message: `Missing columns: ${missing.join(", ")}`,
        },
      ],
    };
  }

  const col = (header: string) => headerMap.get(header.toLowerCase());

  // Columns pasted under the wrong headings: say so once, not on every row.
  for (const header of hasCrDr ? ["CR", "DR"] : []) {
    const filled: string[] = [];
    sheet.eachRow((row, rowNumber) => {
      const text = rowNumber > 1 ? cellText(row.getCell(col(header)!).value) : "";
      if (text) filled.push(text);
    });
    const words = filled.filter((text) => !Number.isFinite(Number(text.replace(/,/g, ""))));
    if (words.length >= 3 && words.length > filled.length / 2) {
      return {
        rows: [],
        issues: [
          {
            rowNumber: 1,
            message: `The ${header} column has words like "${words[0].slice(0, 30)}", not amounts. The headings in row 1 do not match the columns below them. Correct the headings and choose the file again.`,
          },
        ],
      };
    }
  }
  const rows: TransactionImportRow[] = [];
  const issues: TransactionImportIssue[] = [];

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      return;
    }

    const read = (header: string) => {
      const index = col(header);
      return index ? cellText(row.getCell(index).value) : "";
    };

    const dateRaw = read("Date");
    let bookName = read("Book");
    let bookTypeRaw = read("Book Type");
    const bookGroupName = read("Book Group") || undefined;
    const linkBookName = read("Link Book");
    const linkBookTypeRaw = read("Link Book Type");
    const linkGroupName = read("Link Group") || undefined;
    const crRaw = read("CR");
    const drRaw = read("DR");
    const typeRaw = read("Type");
    const amountRaw = read("Amount");
    const particular = read("Particular") || undefined;

    // A row with only names is one of the template's hidden rows.
    if (!dateRaw && !crRaw && !drRaw && !typeRaw && !amountRaw && !particular) {
      return;
    }

    if (fixedBook && !bookName) {
      bookName = fixedBook.name;
      bookTypeRaw = fixedBook.recordType === "account-book" ? "Account Book" : "Ledger Book";
    }

    const date = parseOpenDate(dateRaw);
    if (!date) {
      issues.push({ rowNumber, message: "Date is required. Use DD-MM-YY." });
      return;
    }
    if (!isWithinDays(date, fireDate(fyStart), fireDate(fyEnd))) {
      issues.push({ rowNumber, message: "Date must fall inside this financial year." });
      return;
    }

    if (!bookName) {
      issues.push({ rowNumber, message: "Book is required." });
      return;
    }
    if (!linkBookName) {
      issues.push({ rowNumber, message: "Link Book is required." });
      return;
    }
    if (sameName(bookName, linkBookName)) {
      issues.push({ rowNumber, message: "Book and Link Book must be different." });
      return;
    }
    if (fixedBook && !sameName(bookName, fixedBook.name)) {
      issues.push({ rowNumber, message: `This import is only for "${fixedBook.name}".` });
      return;
    }

    // Older templates name the kind of book; new ones leave it to the books themselves.
    const bookType = bookTypeRaw ? matchBookType(bookTypeRaw) : undefined;
    if (bookType === null) {
      issues.push({ rowNumber, message: `Book Type must be Account Book or Ledger Book. Got "${bookTypeRaw}".` });
      return;
    }
    const linkBookType = linkBookTypeRaw ? matchBookType(linkBookTypeRaw) : undefined;
    if (linkBookType === null) {
      issues.push({ rowNumber, message: `Link Book Type must be Account Book or Ledger Book. Got "${linkBookTypeRaw}".` });
      return;
    }

    const resolved = resolveImportAmount({
      crRaw,
      drRaw,
      typeRaw,
      amountRaw,
      hasCrDr,
      hasLegacy,
    });
    if ("message" in resolved) {
      issues.push({
        rowNumber,
        message: resolved.message,
      });
      return;
    }
    const { type, amount } = resolved;

    rows.push({
      rowNumber,
      date,
      bookName,
      bookType: fixedBook ? fixedBook.recordType : bookType,
      bookGroupName,
      linkBookName,
      linkBookType,
      linkGroupName,
      type,
      amount,
      particular,
    });
  });

  rows.sort((left, right) => left.date.getTime() - right.date.getTime());

  return { rows, issues };
}

export async function parseTransactionImportBuffer(
  buffer: ArrayBuffer,
  fyStart: Date,
  fyEnd: Date,
  fixedBook?: FixedImportBook
): Promise<{ rows: TransactionImportRow[]; issues: TransactionImportIssue[] }> {
  const workbook = await newWorkbook();
  await workbook.xlsx.load(buffer);
  return parseTransactionImportWorkbook(workbook, fyStart, fyEnd, fixedBook);
}

export async function parseTransactionImportFile(
  file: File,
  fyStart: Date,
  fyEnd: Date,
  fixedBook?: FixedImportBook
): Promise<{ rows: TransactionImportRow[]; issues: TransactionImportIssue[] }> {
  return parseTransactionImportBuffer(
    await file.arrayBuffer(),
    fyStart,
    fyEnd,
    fixedBook
  );
}

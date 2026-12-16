"use client";

import { fireDate, isWithinDays } from "@/schema-utils";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import ExcelJS from "exceljs";
import { BookType } from "./_schema";

dayjs.extend(customParseFormat);

export const TRANSACTION_IMPORT_HEADERS = [
  "Date",
  "Book",
  "Book Type",
  "If Book Missing",
  "Book Group",
  "Link Book",
  "Link Book Type",
  "If Link Missing",
  "Link Group",
  "CR",
  "DR",
  "Particular",
] as const;

export const BOOK_TYPE_OPTIONS = ["Account Book", "Ledger Book"] as const;
export const MISSING_BOOK_OPTIONS = ["Create", "Require existing"] as const;

export const ACCOUNT_TRANSACTION_IMPORT_HEADERS = [
  "Date",
  "Link Book",
  "Link Book Type",
  "If Link Missing",
  "Link Group",
  "CR",
  "DR",
  "Particular",
] as const;

export type FixedImportBook = {
  name: string;
  recordType: BookType;
};

export type TransactionImportRow = {
  rowNumber: number;
  date: Date;
  bookName: string;
  bookType: BookType;
  createBook: boolean;
  bookGroupName?: string;
  linkBookName: string;
  linkBookType: BookType;
  createLinkBook: boolean;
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
};

export type ImportGroupOption = {
  name: string;
  type: "Account" | "Ledger";
};

/** Blank means Create, so older templates keep working. */
export function matchCreateChoice(raw: string): boolean | null {
  const needle = raw.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  if (needle === "create" || needle === "yes" || needle === "y" || needle === "new") {
    return true;
  }
  if (
    needle === "require existing" ||
    needle === "existing" ||
    needle === "no" ||
    needle === "n" ||
    needle === "skip" ||
    needle === "must exist"
  ) {
    return false;
  }
  return null;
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
  const amount = Number(raw.replace(/,/g, ""));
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
  const crFilled = input.crRaw !== "";
  const drFilled = input.drRaw !== "";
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

function parseOpenDate(raw: string): Date | null {
  if (!raw) {
    return null;
  }
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    const parsed = dayjs("1899-12-30").add(serial, "day");
    return parsed.isValid() ? parsed.toDate() : null;
  }
  if (/^\d{1,2}-\d{1,2}-\d{2}$/.test(raw)) {
    const parsed = dayjs(raw, ["DD-MM-YY", "D-M-YY"], true);
    return parsed.isValid() ? parsed.toDate() : null;
  }
  const parsed = dayjs(raw);
  return parsed.isValid() ? parsed.toDate() : null;
}

export async function downloadTransactionImportTemplate(
  fyStart: Date,
  books: ExistingBookOption[],
  groups: ImportGroupOption[] = [],
  fixedBook?: FixedImportBook
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "RNG Books";

  const sheet = workbook.addWorksheet("Transactions");
  const headers = fixedBook
    ? ACCOUNT_TRANSACTION_IMPORT_HEADERS
    : TRANSACTION_IMPORT_HEADERS;
  sheet.columns = headers.map((header) => ({
    header,
    key: header,
    width: header === "Particular" ? 28 : 18,
  }));
  sheet.getRow(1).font = { bold: true };

  const sampleAccount =
    books.find((book) => book.recordType === "account-book")?.name ||
    "Cash Account";
  const sampleLedger =
    books.find((book) => book.recordType === "ledger-book")?.name ||
    "Party Ledger";

  const sampleAccountGroup =
    groups.find((group) => group.type === "Account")?.name || "";
  const sampleLedgerGroup =
    groups.find((group) => group.type === "Ledger")?.name || "";

  const linkIsAccount = fixedBook?.recordType === "ledger-book";
  const sampleBook = sampleAccount;
  const sampleBookType = "Account Book";
  const sampleBookGroup = sampleAccountGroup;
  let sampleLink = linkIsAccount ? sampleAccount : sampleLedger;
  let sampleLinkType = linkIsAccount ? "Account Book" : "Ledger Book";
  let sampleLinkGroup = linkIsAccount ? sampleAccountGroup : sampleLedgerGroup;
  const sameName = (left: string, right: string) =>
    left.toLowerCase() === right.toLowerCase();
  if (fixedBook && sameName(sampleLink, fixedBook.name)) {
    sampleLink = linkIsAccount ? "Cash Account" : "Party Ledger";
    sampleLinkGroup = "";
    if (sameName(sampleLink, fixedBook.name)) {
      sampleLink = linkIsAccount ? "Bank Account" : "Other Ledger";
    }
  } else if (!fixedBook && sameName(sampleBook, sampleLink)) {
    sampleLink = "Party Ledger";
    sampleLinkType = "Ledger Book";
    sampleLinkGroup = "";
    if (sameName(sampleBook, sampleLink)) {
      sampleLink = "Other Ledger";
    }
  }

  const sampleDate = dayjs(fyStart).format("DD-MM-YY");
  const sampleNote = "Remove sample rows before import";
  const sampleAmounts: { CR: number | ""; DR: number | "" }[] = [
    { CR: 1000, DR: "" },
    { CR: "", DR: 1000 },
  ];
  for (const amounts of sampleAmounts) {
    sheet.addRow(
      fixedBook
        ? {
            Date: sampleDate,
            "Link Book": sampleLink,
            "Link Book Type": sampleLinkType,
            "If Link Missing": "Create",
            "Link Group": sampleLinkGroup,
            CR: amounts.CR,
            DR: amounts.DR,
            Particular: sampleNote,
          }
        : {
            Date: sampleDate,
            Book: sampleBook,
            "Book Type": sampleBookType,
            "If Book Missing": "Create",
            "Book Group": sampleBookGroup,
            "Link Book": sampleLink,
            "Link Book Type": sampleLinkType,
            "If Link Missing": "Create",
            "Link Group": sampleLinkGroup,
            CR: amounts.CR,
            DR: amounts.DR,
            Particular: sampleNote,
          }
    );
  }

  const types = workbook.addWorksheet("Book Types");
  types.columns = [{ header: "Book Type", key: "type", width: 18 }];
  types.getRow(1).font = { bold: true };
  BOOK_TYPE_OPTIONS.forEach((type) => types.addRow({ type }));

  const existing = workbook.addWorksheet("Existing Books");
  existing.columns = [
    { header: "Name", key: "name", width: 28 },
    { header: "Book Type", key: "type", width: 16 },
  ];
  existing.getRow(1).font = { bold: true };
  [...books]
    .sort((left, right) => left.name.localeCompare(right.name))
    .forEach((book) => {
      existing.addRow({
        name: book.name,
        type:
          book.recordType === "account-book" ? "Account Book" : "Ledger Book",
      });
    });

  const missing = workbook.addWorksheet("Missing Actions");
  missing.columns = [{ header: "If missing", key: "action", width: 20 }];
  missing.getRow(1).font = { bold: true };
  MISSING_BOOK_OPTIONS.forEach((action) => missing.addRow({ action }));

  const groupSheet = workbook.addWorksheet("Groups");
  groupSheet.columns = [
    { header: "Name", key: "name", width: 28 },
    { header: "Type", key: "type", width: 16 },
  ];
  groupSheet.getRow(1).font = { bold: true };
  [...groups]
    .sort((left, right) => left.name.localeCompare(right.name))
    .forEach((group) => {
      groupSheet.addRow({
        name: group.name,
        type: group.type === "Account" ? "Account" : "Ledger",
      });
    });
  const groupListEnd = Math.max(groups.length + 1, 2);

  const help = workbook.addWorksheet("Instructions");
  help.columns = [{ header: "How to fill", key: "line", width: 110 }];
  help.getRow(1).font = { bold: true };
  const instructionLines = fixedBook
    ? [
        `Every row is posted on "${fixedBook.name}". The first two rows are samples. Delete the sample rows before importing.`,
        `Write the amount in CR or in DR, and leave the other cell blank. CR is a credit on ${fixedBook.name}. DR is a debit.`,
        "Link Book is the other side of the entry. It can be an account or a ledger.",
        "If Link Missing: Create adds that book when the name is new. Require existing stops that row.",
        "Link Group is used only when creating. Leave it blank to use Imported Accounts or Imported Ledgers.",
        "A new group name is created under Balance Sheet or Capital A/c.",
        "Date format is DD-MM-YY and must fall inside the financial year.",
      ]
    : [
        "Use the Transactions sheet. The first two rows are samples. Delete the sample rows before importing.",
        "Each row creates one transaction between Book and Link Book.",
        "Write the amount in CR or in DR, and leave the other cell blank. CR is a credit on the Book column. DR is a debit.",
        "Book Type / Link Book Type must be Account Book or Ledger Book. Use the dropdown.",
        "If Book Missing / If Link Missing: Create adds the book when the name is new. Require existing stops that row.",
        "Book Group / Link Group is used only when creating. Leave it blank to use Imported Accounts or Imported Ledgers.",
        "A new group name is created under Balance Sheet or Capital A/c. An existing name must match the book type.",
        "Existing Books sheet lists names already in this year. Groups sheet lists groups.",
        "Date format is DD-MM-YY and must fall inside the financial year.",
      ];
  instructionLines.forEach((line) => help.addRow({ line }));

  for (let row = 2; row <= 1000; row += 1) {
    if (fixedBook) {
      sheet.getCell(`C${row}`).dataValidation = {
        type: "list",
        allowBlank: false,
        formulae: ["'Book Types'!$A$2:$A$3"],
        showErrorMessage: true,
        errorTitle: "Link Book Type",
        error: "Pick Account Book or Ledger Book.",
      };
      sheet.getCell(`D${row}`).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: ["'Missing Actions'!$A$2:$A$3"],
        showErrorMessage: true,
        errorTitle: "If Link Missing",
        error: "Pick Create or Require existing.",
      };
      if (groups.length > 0) {
        sheet.getCell(`E${row}`).dataValidation = {
          type: "list",
          allowBlank: true,
          formulae: [`Groups!$A$2:$A$${groupListEnd}`],
          showErrorMessage: true,
          errorStyle: "warning",
          errorTitle: "Link Group",
          error: "Pick a group, leave blank, or type a new group name.",
        };
      }
      continue;
    }
    sheet.getCell(`C${row}`).dataValidation = {
      type: "list",
      allowBlank: false,
      formulae: ["'Book Types'!$A$2:$A$3"],
      showErrorMessage: true,
      errorTitle: "Book Type",
      error: "Pick Account Book or Ledger Book.",
    };
    sheet.getCell(`D${row}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: ["'Missing Actions'!$A$2:$A$3"],
      showErrorMessage: true,
      errorTitle: "If Book Missing",
      error: "Pick Create or Require existing.",
    };
    if (groups.length > 0) {
      sheet.getCell(`E${row}`).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [`Groups!$A$2:$A$${groupListEnd}`],
        showErrorMessage: true,
        errorStyle: "warning",
        errorTitle: "Book Group",
        error: "Pick a group, leave blank, or type a new group name.",
      };
      sheet.getCell(`I${row}`).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [`Groups!$A$2:$A$${groupListEnd}`],
        showErrorMessage: true,
        errorStyle: "warning",
        errorTitle: "Link Group",
        error: "Pick a group, leave blank, or type a new group name.",
      };
    }
    sheet.getCell(`G${row}`).dataValidation = {
      type: "list",
      allowBlank: false,
      formulae: ["'Book Types'!$A$2:$A$3"],
      showErrorMessage: true,
      errorTitle: "Link Book Type",
      error: "Pick Account Book or Ledger Book.",
    };
    sheet.getCell(`H${row}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: ["'Missing Actions'!$A$2:$A$3"],
      showErrorMessage: true,
      errorTitle: "If Link Missing",
      error: "Pick Create or Require existing.",
    };
  }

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
    ? (["Date", "Link Book", "Link Book Type"] as const)
    : ([
        "Date",
        "Book",
        "Book Type",
        "Link Book",
        "Link Book Type",
      ] as const);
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
    let createBookRaw = read("If Book Missing");
    const bookGroupName = read("Book Group") || undefined;
    const linkBookName = read("Link Book");
    const linkBookTypeRaw = read("Link Book Type");
    const createLinkRaw = read("If Link Missing");
    const linkGroupName = read("Link Group") || undefined;
    const crRaw = read("CR");
    const drRaw = read("DR");
    const typeRaw = read("Type");
    const amountRaw = read("Amount");
    const particular = read("Particular") || undefined;

    if (
      !dateRaw &&
      !bookName &&
      !bookTypeRaw &&
      !createBookRaw &&
      !bookGroupName &&
      !linkBookName &&
      !linkBookTypeRaw &&
      !createLinkRaw &&
      !linkGroupName &&
      !crRaw &&
      !drRaw &&
      !typeRaw &&
      !amountRaw &&
      !particular
    ) {
      return;
    }

    if (fixedBook && !bookName) {
      bookName = fixedBook.name;
      bookTypeRaw =
        fixedBook.recordType === "account-book" ? "Account Book" : "Ledger Book";
      createBookRaw = "Require existing";
    }

    const date = parseOpenDate(dateRaw);
    if (!date) {
      issues.push({
        rowNumber,
        message: "Date is required. Use DD-MM-YY.",
      });
      return;
    }
    if (!isWithinDays(date, fireDate(fyStart), fireDate(fyEnd))) {
      issues.push({
        rowNumber,
        message: "Date must fall inside this financial year.",
      });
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
    if (bookName.toLowerCase() === linkBookName.toLowerCase()) {
      issues.push({
        rowNumber,
        message: "Book and Link Book must be different.",
      });
      return;
    }

    const bookType = matchBookType(bookTypeRaw);
    if (!bookType) {
      issues.push({
        rowNumber,
        message: `Book Type must be Account Book or Ledger Book. Got "${bookTypeRaw}".`,
      });
      return;
    }

    let createBook = matchCreateChoice(createBookRaw);
    if (
      fixedBook &&
      (bookName.toLowerCase() !== fixedBook.name.toLowerCase() ||
        bookType !== fixedBook.recordType)
    ) {
      issues.push({
        rowNumber,
        message: `This import is only for "${fixedBook.name}".`,
      });
      return;
    }
    if (fixedBook) {
      createBook = false;
    }
    if (createBook === null) {
      issues.push({
        rowNumber,
        message: `If Book Missing must be Create or Require existing. Got "${createBookRaw}".`,
      });
      return;
    }

    const linkBookType = matchBookType(linkBookTypeRaw);
    if (!linkBookType) {
      issues.push({
        rowNumber,
        message: `Link Book Type must be Account Book or Ledger Book. Got "${linkBookTypeRaw}".`,
      });
      return;
    }

    const createLinkBook = matchCreateChoice(createLinkRaw);
    if (createLinkBook === null) {
      issues.push({
        rowNumber,
        message: `If Link Missing must be Create or Require existing. Got "${createLinkRaw}".`,
      });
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
      bookType,
      createBook,
      bookGroupName,
      linkBookName,
      linkBookType,
      createLinkBook,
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
  const workbook = new ExcelJS.Workbook();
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

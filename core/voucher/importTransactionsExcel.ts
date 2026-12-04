"use client";

import { fireDate, isWithinDays } from "@/schema-utils";
import dayjs from "dayjs";
import ExcelJS from "exceljs";
import { BookType } from "./_schema";

export const TRANSACTION_IMPORT_HEADERS = [
  "Date",
  "Book",
  "Book Type",
  "Link Book",
  "Link Book Type",
  "Type",
  "Amount",
  "Particular",
] as const;

export const BOOK_TYPE_OPTIONS = ["Account Book", "Ledger Book"] as const;
export const ENTRY_TYPE_OPTIONS = ["CR", "DR"] as const;

export type TransactionImportRow = {
  rowNumber: number;
  date: Date;
  bookName: string;
  bookType: BookType;
  linkBookName: string;
  linkBookType: BookType;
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

function parseOpenDate(raw: string): Date | null {
  if (!raw) {
    return null;
  }
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    const parsed = dayjs("1899-12-30").add(serial, "day");
    return parsed.isValid() ? parsed.toDate() : null;
  }
  const parsed = dayjs(raw);
  return parsed.isValid() ? parsed.toDate() : null;
}

export async function downloadTransactionImportTemplate(
  fyStart: Date,
  books: ExistingBookOption[]
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "RNG Books";

  const sheet = workbook.addWorksheet("Transactions");
  sheet.columns = TRANSACTION_IMPORT_HEADERS.map((header) => ({
    header,
    key: header,
    width: header === "Particular" ? 28 : 16,
  }));
  sheet.getRow(1).font = { bold: true };

  const sampleAccount =
    books.find((book) => book.recordType === "account-book")?.name ||
    "Cash Account";
  const sampleLedger =
    books.find((book) => book.recordType === "ledger-book")?.name ||
    "Party Ledger";

  sheet.addRow({
    Date: dayjs(fyStart).format("YYYY-MM-DD"),
    Book: sampleAccount,
    "Book Type": "Account Book",
    "Link Book": sampleLedger,
    "Link Book Type": "Ledger Book",
    Type: "DR",
    Amount: 1000,
    Particular: "Remove this sample row before import",
  });

  const types = workbook.addWorksheet("Book Types");
  types.columns = [{ header: "Book Type", key: "type", width: 18 }];
  types.getRow(1).font = { bold: true };
  BOOK_TYPE_OPTIONS.forEach((type) => types.addRow({ type }));

  const entryTypes = workbook.addWorksheet("Entry Types");
  entryTypes.columns = [{ header: "Type", key: "type", width: 10 }];
  entryTypes.getRow(1).font = { bold: true };
  ENTRY_TYPE_OPTIONS.forEach((type) => entryTypes.addRow({ type }));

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

  const help = workbook.addWorksheet("Instructions");
  help.columns = [{ header: "How to fill", key: "line", width: 100 }];
  help.getRow(1).font = { bold: true };
  [
    "Use the Transactions sheet. Delete the sample row before importing.",
    "Each row creates one transaction between Book and Link Book.",
    "Type is CR or DR on the Book column. Any casing works.",
    "Book Type / Link Book Type must be Account Book or Ledger Book. Use the dropdown.",
    "If a book name already exists, that book is used. If not, a new book of that type is created.",
    "Existing Books sheet lists names already in this year.",
    "Date must fall inside the financial year.",
  ].forEach((line) => help.addRow({ line }));

  for (let row = 2; row <= 1000; row += 1) {
    sheet.getCell(`C${row}`).dataValidation = {
      type: "list",
      allowBlank: false,
      formulae: ["'Book Types'!$A$2:$A$3"],
      showErrorMessage: true,
      errorTitle: "Book Type",
      error: "Pick Account Book or Ledger Book.",
    };
    sheet.getCell(`E${row}`).dataValidation = {
      type: "list",
      allowBlank: false,
      formulae: ["'Book Types'!$A$2:$A$3"],
      showErrorMessage: true,
      errorTitle: "Link Book Type",
      error: "Pick Account Book or Ledger Book.",
    };
    sheet.getCell(`F${row}`).dataValidation = {
      type: "list",
      allowBlank: false,
      formulae: ["'Entry Types'!$A$2:$A$3"],
      showErrorMessage: true,
      errorTitle: "Type",
      error: "Pick CR or DR.",
    };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "rng-books-transactions-import.xlsx";
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function parseTransactionImportFile(
  file: File,
  fyStart: Date,
  fyEnd: Date
): Promise<{ rows: TransactionImportRow[]; issues: TransactionImportIssue[] }> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());

  const sheet =
    workbook.getWorksheet("Transactions") ||
    workbook.worksheets.find(
      (item) =>
        !["instructions", "book types", "entry types", "existing books"].includes(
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

  const required = [
    "Date",
    "Book",
    "Book Type",
    "Link Book",
    "Link Book Type",
    "Type",
    "Amount",
  ] as const;
  const missing = required.filter(
    (header) => !headerMap.has(header.toLowerCase())
  );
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
    const bookName = read("Book");
    const bookTypeRaw = read("Book Type");
    const linkBookName = read("Link Book");
    const linkBookTypeRaw = read("Link Book Type");
    const typeRaw = read("Type");
    const amountRaw = read("Amount");
    const particular = read("Particular") || undefined;

    if (
      !dateRaw &&
      !bookName &&
      !bookTypeRaw &&
      !linkBookName &&
      !linkBookTypeRaw &&
      !typeRaw &&
      !amountRaw &&
      !particular
    ) {
      return;
    }

    const date = parseOpenDate(dateRaw);
    if (!date) {
      issues.push({
        rowNumber,
        message: "Date is required. Use YYYY-MM-DD.",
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

    const linkBookType = matchBookType(linkBookTypeRaw);
    if (!linkBookType) {
      issues.push({
        rowNumber,
        message: `Link Book Type must be Account Book or Ledger Book. Got "${linkBookTypeRaw}".`,
      });
      return;
    }

    const type = matchEntryType(typeRaw);
    if (!type) {
      issues.push({
        rowNumber,
        message: `Type must be CR or DR. Got "${typeRaw}".`,
      });
      return;
    }

    const amount = Number(amountRaw.replace(/,/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) {
      issues.push({
        rowNumber,
        message: "Amount must be a number greater than zero.",
      });
      return;
    }

    rows.push({
      rowNumber,
      date,
      bookName,
      bookType,
      linkBookName,
      linkBookType,
      type,
      amount,
      particular,
    });
  });

  rows.sort((left, right) => left.date.getTime() - right.date.getTime());

  return { rows, issues };
}

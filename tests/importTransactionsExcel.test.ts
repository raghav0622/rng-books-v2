import ExcelJS from "exceljs";
import { describe, expect, it, vi } from "vitest";
import {
  buildTransactionImportTemplate,
  findImportBook,
  matchBookType,
  missingImportBooks,
  parseTransactionImportWorkbook,
  resolveImportAmount,
  TRANSACTION_IMPORT_HEADERS,
} from "@/core/voucher/importTransactionsExcel";

describe("importTransactionsExcel helpers", () => {
  describe("matchBookType", () => {
    it("normalizes common labels", () => {
      expect(matchBookType("Account Book")).toBe("account-book");
      expect(matchBookType("ledger-book")).toBe("ledger-book");
    });

    it("rejects empty or unknown types", () => {
      expect(matchBookType("")).toBeNull();
      expect(matchBookType("Journal")).toBeNull();
    });
  });

  describe("resolveImportAmount", () => {
    const crDrTemplate = {
      crRaw: "",
      drRaw: "",
      typeRaw: "",
      amountRaw: "",
      hasCrDr: true,
      hasLegacy: false,
    };

    it("reads CR column and rejects both sides filled", () => {
      expect(
        resolveImportAmount({ ...crDrTemplate, crRaw: "1,500", drRaw: "" })
      ).toEqual({ type: "CR", amount: 1500 });
      expect(
        resolveImportAmount({ ...crDrTemplate, crRaw: "10", drRaw: "10" })
      ).toEqual({ message: "Put the amount in CR or DR, not both." });
    });

    it("requires positive numeric amounts", () => {
      expect(
        resolveImportAmount({ ...crDrTemplate, drRaw: "0" })
      ).toEqual({ message: "DR must be a number greater than zero." });
      expect(
        resolveImportAmount({ ...crDrTemplate, crRaw: "abc" })
      ).toEqual({ message: "CR must be a number greater than zero." });
    });

    it("falls back to legacy Type + Amount columns", () => {
      expect(
        resolveImportAmount({
          crRaw: "",
          drRaw: "",
          typeRaw: "dr",
          amountRaw: "250",
          hasCrDr: false,
          hasLegacy: true,
        })
      ).toEqual({ type: "DR", amount: 250 });
    });
  });
});

describe("parseTransactionImportWorkbook", () => {
  const fyStart = new Date(2024, 3, 1);
  const fyEnd = new Date(2025, 2, 31);

  function workbookFromRows(headers: readonly string[], rows: string[][]) {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Transactions");
    sheet.addRow([...headers]);
    rows.forEach((row) => sheet.addRow(row));
    return workbook;
  }

  it("reads the new template: no book kind, the books decide", () => {
    const workbook = workbookFromRows(TRANSACTION_IMPORT_HEADERS, [["10-04-24", "Cash", "Sale", "500", "", "Party"]]);
    const { rows, issues } = parseTransactionImportWorkbook(workbook, fyStart, fyEnd);
    expect(issues).toHaveLength(0);
    expect(rows[0]).toMatchObject({ bookName: "Cash", linkBookName: "Party", type: "DR", amount: 500 });
    expect(rows[0].bookType).toBeUndefined();
  });

  it("still reads an old template with kinds and groups", () => {
    const old = ["Date", "Book", "Book Type", "If Book Missing", "Book Group", "Link Book", "Link Book Type", "If Link Missing", "Link Group", "CR", "DR", "Particular"];
    const workbook = workbookFromRows(old, [
      ["10-04-24", "Cash", "Account Book", "Create", "", "Party", "Ledger Book", "Create", "Debtors", "", "500", "Sale"],
    ]);
    const { rows, issues } = parseTransactionImportWorkbook(workbook, fyStart, fyEnd);
    expect(issues).toHaveLength(0);
    expect(rows[0]).toMatchObject({ bookType: "account-book", linkBookType: "ledger-book", linkGroupName: "Debtors" });
  });

  it("goes by the headings: whichever of DR and CR is first, each amount is still on its own side", () => {
    const rows = [["10-04-24", "Sale", "Cash", "", "500", "Party"], ["11-04-24", "Tea", "Cash", "40", "", "Office"]];
    const workbook = workbookFromRows(["Date", "Particular", "Book", "DR", "CR", "Link Book"], rows);
    const read = parseTransactionImportWorkbook(workbook, fyStart, fyEnd);
    expect(read.issues).toHaveLength(0);
    expect(read.rows.map(({ type, amount, particular }) => [type, amount, particular])).toEqual([["CR", 500, "Sale"], ["DR", 40, "Tea"]]);
  });

  it("reports a bad amount row", () => {
    const workbook = workbookFromRows(TRANSACTION_IMPORT_HEADERS, [["10-04-24", "Cash", "Both", "10", "10", "Party"]]);
    const { rows, issues } = parseTransactionImportWorkbook(workbook, fyStart, fyEnd);
    expect(rows).toHaveLength(0);
    expect(issues.some((item) => /CR or DR/i.test(item.message))).toBe(true);
  });

  it("says once that the headings do not match the columns", () => {
    const line = (what: string, dr: string) => ["10-04-24", what, "", dr, "Rent"];
    const workbook = workbookFromRows(["Date", "CR", "DR", "Particular", "Link Book"], [line("FOOD", "540"), line("Petrol", "470"), line("Gym", "1600")]);
    const { rows, issues } = parseTransactionImportWorkbook(workbook, fyStart, fyEnd, { name: "Bank", recordType: "account-book" });
    expect(rows).toHaveLength(0);
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toContain('"FOOD"');
  });

  it("rounds an Excel sum to paise", () => {
    const workbook = workbookFromRows(["Date", "Particular", "CR", "DR", "Link Book"], [["10-04-24", "Oil", "", "474.91999999999996", "Rent"]]);
    const { rows } = parseTransactionImportWorkbook(workbook, fyStart, fyEnd, { name: "Bank", recordType: "account-book" });
    expect(rows[0].amount).toBe(474.92);
  });

  it("posts every row on the fixed book", () => {
    const workbook = workbookFromRows(["Date", "Link Book", "CR", "DR", "Particular"], [["10-04-24", "Rent", "", "900", ""]]);
    const { rows } = parseTransactionImportWorkbook(workbook, fyStart, fyEnd, { name: "Bank", recordType: "account-book" });
    expect(rows[0]).toMatchObject({ bookName: "Bank", bookType: "account-book", linkBookName: "Rent" });
  });
});

describe("books named in an import", () => {
  const books = [
    { id: "a", name: "Cash", recordType: "account-book" as const },
    { id: "l", name: "Rent", recordType: "ledger-book" as const },
    { id: "x", name: "Sharma", recordType: "account-book" as const },
    { id: "y", name: "Sharma", recordType: "ledger-book" as const },
  ];

  it("finds a book by name, any case", () => {
    expect(findImportBook(" cash ", undefined, books)).toEqual({ book: books[0] });
    expect(findImportBook("Sharma", undefined, books)).toEqual({ ambiguous: true });
    expect(findImportBook("Sharma", "ledger-book", books)).toEqual({ book: books[3] });
    expect(findImportBook("Gupta", undefined, books)).toEqual({ missing: true });
  });

  it("lists each new name once with its rows", () => {
    const row = (n: number, book: string, link: string) => ({ rowNumber: n, date: new Date(), bookName: book, linkBookName: link, type: "CR" as const, amount: 1 });
    const missing = missingImportBooks([row(2, "Cash", "Gupta"), row(3, "gupta", "Rent"), row(4, "New Bank", "Rent")], books);
    expect(missing.map((item) => [item.name, item.rows])).toEqual([
      ["Gupta", [2, 3]],
      ["New Bank", [4]],
    ]);
  });
});

describe("import template", () => {
  it("has a book dropdown over the Books sheet and no create columns", async () => {
    const books = [
      { id: "a", name: "Cash", recordType: "account-book" as const, groupName: "Cash-in-Hand" },
      { id: "l", name: "Rent", recordType: "ledger-book" as const, groupName: "Expenses" },
    ];
    const workbook = await buildTransactionImportTemplate(new Date(2024, 3, 1), books);
    const sheet = workbook.getWorksheet("Transactions")!;
    expect(sheet.getRow(1).values).toEqual([undefined, "Date", "Book", "Particular", "DR", "CR", "Link Book"]);
    expect(sheet.getCell("E5").dataValidation).toMatchObject({ type: "decimal" });
    expect(sheet.getCell("D5").dataValidation).toMatchObject({ type: "decimal" });
    expect(sheet.getCell("F5").dataValidation).toMatchObject({ type: "list", formulae: ["Books!$A$2:$A$3"] });
    expect(sheet.getCell("B5").dataValidation).toMatchObject({ type: "list" });
    const list = workbook.getWorksheet("Books")!;
    expect(list.getRow(2).values).toEqual([undefined, "Cash", "Account", "Cash-in-Hand"]);
  });

  it("leaves the fixed book out of its own dropdown", async () => {
    const books = [
      { id: "a", name: "Bank", recordType: "account-book" as const },
      { id: "l", name: "Rent", recordType: "ledger-book" as const },
    ];
    const workbook = await buildTransactionImportTemplate(new Date(2024, 3, 1), books, { name: "Bank", recordType: "account-book" });
    expect(workbook.getWorksheet("Transactions")!.getRow(1).values).toEqual([undefined, "Date", "Particular", "DR", "CR", "Link Book"]);
    expect(workbook.getWorksheet("Transactions")!.getCell("E5").dataValidation).toMatchObject({ type: "list" });
    expect(workbook.getWorksheet("Transactions")!.getCell("C5").dataValidation).toMatchObject({ type: "decimal" });
    expect(workbook.getWorksheet("Books")!.rowCount).toBe(2);
  });
});

// Every page of the app loads this module: the 900 kB library must not come with it.
it("loads the Excel library only when a file is read or a template is made", async () => {
  const loaded = vi.fn();
  vi.doMock("exceljs", async (load) => {
    loaded();
    return load();
  });
  vi.resetModules();
  const fresh = await import("@/core/voucher/importTransactionsExcel");
  expect(loaded).not.toHaveBeenCalled();
  const file = await fresh.buildTransactionImportTemplate(new Date(2024, 3, 1), []);
  expect(loaded).toHaveBeenCalledTimes(1);
  file.getWorksheet("Transactions")!.getRow(2).values = ["05-04-2024", "Cash", "Tea", 40, null, "Office"];
  const { rows } = await fresh.parseTransactionImportBuffer((await file.xlsx.writeBuffer()) as ArrayBuffer, new Date(2024, 3, 1), new Date(2025, 2, 31));
  expect(rows).toMatchObject([{ bookName: "Cash", linkBookName: "Office", type: "DR", amount: 40 }]);
  vi.doUnmock("exceljs");
});

it("says what to do when the Excel library cannot be fetched", async () => {
  vi.doMock("exceljs", () => {
    throw new Error("Loading chunk 77 failed.");
  });
  vi.resetModules();
  const fresh = await import("@/core/voucher/importTransactionsExcel");
  await expect(fresh.buildTransactionImportTemplate(new Date(2024, 3, 1), [])).rejects.toThrow("Check the connection");
  vi.doUnmock("exceljs");
});

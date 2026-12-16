import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  matchBookType,
  matchCreateChoice,
  parseTransactionImportWorkbook,
  resolveImportAmount,
  TRANSACTION_IMPORT_HEADERS,
} from "@/core/voucher/importTransactionsExcel";

describe("importTransactionsExcel helpers", () => {
  describe("matchCreateChoice", () => {
    it("treats blank as Create", () => {
      expect(matchCreateChoice("")).toBe(true);
      expect(matchCreateChoice("   ")).toBe(true);
    });

    it("parses require-existing synonyms", () => {
      expect(matchCreateChoice("require existing")).toBe(false);
      expect(matchCreateChoice("NO")).toBe(false);
    });

    it("returns null for unknown values", () => {
      expect(matchCreateChoice("maybe")).toBeNull();
    });
  });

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

  async function workbookFromRows(rows: string[][]) {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Transactions");
    sheet.addRow([...TRANSACTION_IMPORT_HEADERS]);
    rows.forEach((row) => sheet.addRow(row));
    return workbook;
  }

  it("parses a valid row from an in-memory workbook", async () => {
    const workbook = await workbookFromRows([
      [
        "10-04-24",
        "Cash",
        "Account Book",
        "Create",
        "Balance Sheet",
        "Party",
        "Ledger Book",
        "Create",
        "Capital A/C",
        "",
        "500",
        "Sale",
      ],
    ]);
    const { rows, issues } = parseTransactionImportWorkbook(
      workbook,
      fyStart,
      fyEnd
    );
    expect(issues).toHaveLength(0);
    expect(rows).toHaveLength(1);
    expect(rows[0].type).toBe("DR");
    expect(rows[0].amount).toBe(500);
    expect(rows[0].bookName).toBe("Cash");
  });

  it("reports a bad amount row", async () => {
    const workbook = await workbookFromRows([
      [
        "10-04-24",
        "Cash",
        "Account Book",
        "",
        "",
        "Party",
        "Ledger Book",
        "",
        "",
        "10",
        "10",
        "Both sides",
      ],
    ]);
    const { rows, issues } = parseTransactionImportWorkbook(
      workbook,
      fyStart,
      fyEnd
    );
    expect(rows).toHaveLength(0);
    expect(issues.some((item) => /CR or DR/i.test(item.message))).toBe(true);
  });
});
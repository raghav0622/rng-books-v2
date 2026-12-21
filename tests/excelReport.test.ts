import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { excelDate, fillWorkbook, sheetName } from "@/core/report-excel/buildWorkbook";
import { assembleYear } from "@/core/year/watch";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

function sample() {
  const draft = makeDraft();
  const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID });
  const rent = draft.createLedger({ name: "Rent", group: CAPITAL_ACCOUNT_GROUP_ID });
  const sales = draft.createLedger({ name: "Sales", group: CAPITAL_ACCOUNT_GROUP_ID });
  const post = (book: { id: string }, type: "CR" | "DR", amount: number) =>
    draft.createSimpleVoucher({
      amount, type, date: new Date(2024, 4, 1), particular: "=1+1",
      primaryBook: bank.id, primaryBookType: "account-book",
      secondaryBook: book.id, secondaryBookType: "ledger-book",
    });
  post(sales, "CR", 1000);
  post(rent, "DR", 400.25);
  return { fy: assembleYear(draft.data), ids: [rent.id, sales.id, bank.id], bank };
}

const config = { title: "Annual report", statements: true, summaries: true, entries: true };
const values = (sheet: ExcelJS.Worksheet, row: number) => (sheet.getRow(row).values as unknown[]).slice(1);

describe("Excel report", () => {
  it("opens again in Excel with balanced sheets", async () => {
    const { fy, ids } = sample();
    const made = fillWorkbook(new ExcelJS.Workbook(), fy, { ...config, bookIds: ids });
    const back = new ExcelJS.Workbook();
    await back.xlsx.load(await made.xlsx.writeBuffer());
    expect(back.worksheets.map((s) => s.name)).toEqual([
      "Balance Sheet", "Capital Account", "Group totals", "Trial Balance", "Book statements",
    ]);
    const sheet = back.getWorksheet("Balance Sheet")!;
    const total = values(sheet, sheet.rowCount);
    expect(total).toEqual(["Total", 599.75, "Total", 599.75]);
    const trial = back.getWorksheet("Trial Balance")!;
    expect(values(trial, trial.rowCount).slice(3)).toEqual([1000, 1000]);
  });

  it("writes the Indian Dr / Cr side, the right day, and narration as text", () => {
    const { fy, bank } = sample();
    const book = fillWorkbook(new ExcelJS.Workbook(), fy, {
      title: "Account statement", statements: false, summaries: false, entries: true, bookIds: [bank.id],
    });
    expect(book.worksheets.map((s) => s.name)).toEqual(["Bank"]);
    const row = book.worksheets[0].getRow(5);
    expect(row.getCell(2).value).toEqual(new Date(Date.UTC(2024, 4, 1)));
    expect(row.getCell(4).value).toBe("Sales");
    expect(row.getCell(5).type).toBe(ExcelJS.ValueType.String);
    expect(row.getCell(6).value).toBe("");
    expect(row.getCell(7).value).toBe(1000);
    expect(row.getCell(8).value).toBeNull();
    expect(row.getCell(10).value).toBe("Dr");
  });

  it("makes safe, unique sheet names", () => {
    const used = new Set<string>();
    expect(sheetName("A/B: [x]", used)).toBe("A B x");
    expect(sheetName("a b x", used)).toBe("a b x 2");
    expect(sheetName("x".repeat(40), used)).toHaveLength(31);
    expect(excelDate(new Date(2024, 3, 1)).toISOString()).toBe("2024-04-01T00:00:00.000Z");
  });
});

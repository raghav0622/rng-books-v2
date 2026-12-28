import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readOldExcel } from "@/core/bank/oldExcel";
import { parseStatementRows } from "@/core/bank/parseStatement";

const file = (name: string) => {
  const bytes = readFileSync(join(__dirname, "files", name));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};

describe("old Excel files (.xls)", () => {
  it("reads every sheet, with real dates, sums and Hindi text", () => {
    const sheets = readOldExcel(file("old-excel.xls"));
    expect(sheets).toHaveLength(2);
    expect(sheets[0]).toEqual([["Account statement"]]);
    const rows = sheets[1];
    expect(rows[0][0]).toBe("MADE UP BANK - Asha Sharma ₹ खाता");
    expect(rows[2]).toEqual(["Txn Date", "Narration", "Ref No", "Withdrawal Amt.", "Deposit Amt.", "Balance"]);
    // A plain day number and the result of a formula are both dates.
    expect([rows[3][0], rows[72][0]]).toEqual(["2026-04-01", "2026-06-09"]);
    expect(rows[10][1]).toBe("UPI राम KIRANA 7");
    // The last text sits in the second part of the file's text table.
    expect(rows[72][1]).toBe(
      "UPI/DR/433410000069/MADE UP PARTY NUMBER 69 WITH A LONG NAME SO THAT THE TEXT TABLE NEEDS MORE THAN ONE RECORD/OKBANK/party69@ok/Payment"
    );
    expect(rows[74][0]).toBe("Closing balance");
  });

  it("gives a statement that adds up", () => {
    const { lines, skipped } = parseStatementRows(readOldExcel(file("old-excel.xls"))[1]);
    expect(skipped).toEqual([]);
    expect(lines).toHaveLength(70);
    const moved = lines.reduce((sum, line) => sum + (line.type === "CR" ? line.amount : -line.amount), 50000);
    expect(lines[69].balance).toBeCloseTo(moved, 2);
  });

  it("reads the still older Excel 95 kind", () => {
    const rows = readOldExcel(file("old-excel-95.xls"))[1];
    expect(rows[3].slice(0, 3)).toEqual([
      "2026-04-01",
      "UPI/DR/433410000000/MADE UP PARTY NUMBER 0 WITH A LONG NAME SO THAT THE TEXT TABLE NEEDS MORE THAN ONE RECORD/OKBANK/party0@ok/Payment",
      "400000",
    ]);
    expect(parseStatementRows(rows).lines).toHaveLength(70);
  });

  it("says when a file has a password or is no Excel file", () => {
    expect(() => readOldExcel(file("locked.xls"))).toThrow(/password/);
    expect(() => readOldExcel(file("locked.xlsx"))).toThrow(/password/);
    const broken = file("old-excel.xls").slice(0, 700);
    expect(() => readOldExcel(broken)).toThrow(/could not be read/);
  });
});

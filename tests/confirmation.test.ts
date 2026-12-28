import dayjs from "dayjs";
import { describe, expect, it } from "vitest";
import { letterOf, standing } from "@/core/letters/confirmation";

const row = (date: string, type: "CR" | "DR", amount: number, more: object = {}) => ({
  id: date + type, date: dayjs(date).toDate(), type, amount, particular: null, primaryBook: "bank", secondaryBook: "ravi", transacionCategory: "simple", ...more,
});
const rows = [
  row("2024-04-01", "CR", 60000, { transacionCategory: "open", primaryBook: "ravi", secondaryBook: null, particular: "Opening Balance" }),
  row("2024-05-02", "DR", 10000, { particular: "By NEFT", reference: "412233" }),
  row("2024-06-09", "CR", 2500),
  row("2024-08-01", "DR", 5000),
];
const nameOf = (id?: string | null) => ({ bank: "SBI Savings A/c", ravi: "Ravi" })[id ?? ""];

describe("the balance confirmation of a party", () => {
  it("shows every entry up to the day, in the party's Dr and Cr", () => {
    const letter = letterOf(rows, { bookId: "ravi", kind: "account", asOn: dayjs("2024-06-30").toDate(), nameOf });
    expect(letter).toMatchObject({ opening: 60000, dr: 2500, cr: 10000, closing: 52500 });
    expect(letter.lines.map((line) => [dayjs(line.date).format("DD-MM"), line.text, line.dr, line.cr, line.balance])).toEqual([
      ["02-05", "By NEFT (412233)", 0, 10000, 50000],
      ["09-06", "SBI Savings A/c", 2500, 0, 52500],
    ]);
  });

  it("has the sides the other way round for a ledger", () => {
    const letter = letterOf(rows, { bookId: "ravi", kind: "ledger", asOn: dayjs("2025-03-31").toDate(), nameOf });
    expect(letter).toMatchObject({ opening: 60000, dr: 15000, cr: 2500, closing: 47500 });
  });

  it("does not write the reference twice, nor count what comes later the same day twice", () => {
    const twice = [row("2024-05-02", "CR", 10, { particular: "UPI 412233 rent", reference: "412233" })];
    expect(letterOf(twice, { bookId: "ravi", kind: "account", asOn: dayjs("2024-05-02").toDate(), nameOf }).lines[0].text).toBe("UPI 412233 rent");
  });

  it("says who owes whom", () => {
    expect(standing(500, "account")).toBe("receivable from you");
    expect(standing(-500, "account")).toBe("payable to you");
    expect(standing(500, "ledger")).toBe("payable to you");
    expect(standing(-500, "ledger")).toBe("receivable from you");
    expect(standing(0, "ledger")).toBe("nothing due on either side");
  });
});

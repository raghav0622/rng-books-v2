import { describe, expect, it } from "vitest";
import { looksMistyped, matchStatement } from "@/core/bank/matchStatement";
import {
  BankLine,
  balanceBreaks,
  headingOf,
  oldestFirst,
  parseBankAmount,
  parseBankDate,
  parseStatementRows,
  splitDelimited,
} from "@/core/bank/parseStatement";

const d = (day: number, month = 4) => new Date(2026, month - 1, day);

describe("the order of the lines", () => {
  const line = (id: string, day: number): BankLine => ({ id, date: d(day), description: "", type: "DR", amount: 1 });
  const ids = (lines: BankLine[]) => oldestFirst(lines).map((one) => one.id);

  it("turns a statement with the newest line first round, lines of one day too", () => {
    expect(ids([line("c", 3), line("b", 2), line("a", 2)])).toEqual(["a", "b", "c"]);
    expect(ids([line("a", 2), line("b", 2), line("c", 3)])).toEqual(["a", "b", "c"]);
    expect(ids([])).toEqual([]);
  });
});

describe("the bank's running balance", () => {
  const line = (id: string, type: "CR" | "DR", amount: number, balance?: number): BankLine => ({ id, date: d(1), description: "", type, amount, balance });

  it("finds the line whose amount was read wrong", () => {
    const lines = [line("1", "DR", 100, 900), line("2", "CR", 50, 950), line("3", "DR", 20, 700), line("4", "DR", 100, 600)];
    expect(balanceBreaks(lines).map((l) => l.id)).toEqual(["3"]);
  });

  it("also reads statements with the newest line first, and those without balances", () => {
    expect(balanceBreaks([line("1", "DR", 100, 850), line("2", "CR", 50, 950), line("3", "DR", 100, 900)])).toEqual([]);
    expect(balanceBreaks([line("1", "DR", 100), line("2", "CR", 50, 950), line("3", "DR", 100)])).toEqual([]);
  });
});

describe("reading a bank statement", () => {
  it("reads an HDFC-style CSV with a heading block and footer", () => {
    const csv = [
      "HDFC BANK Ltd.,,,,,,",
      "Statement From : 01/04/2026,,,,,,",
      "Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance",
      "********,,,,,,",
      '01/04/26,"UPI-SHARMA, STORES",0001,01/04/26,"1,250.50",,"48,749.50"',
      "03/04/26,NEFT CR-ACME LTD,0002,03/04/26,,50000.00,98749.50",
      "STATEMENT SUMMARY,,,,,,",
      "Opening Balance,,,,50000,,",
    ].join("\r\n");
    const { lines, skipped } = parseStatementRows(splitDelimited(csv));
    expect(skipped).toEqual([]);
    expect(lines.map((l) => [l.date, l.type, l.amount, l.description, l.balance])).toEqual([
      [d(1), "DR", 1250.5, "UPI-SHARMA, STORES", 48749.5],
      [d(3), "CR", 50000, "NEFT CR-ACME LTD", 98749.5],
    ]);
  });

  it("reads one Amount column with a Dr / Cr column", () => {
    const { lines } = parseStatementRows([
      ["Transaction Date", "Description", "Dr/Cr", "Amount(INR)", "Balance(INR)"],
      ["05-Apr-2026", "ATM", "DR", "2,000.00", "1000"],
      ["06-APR-2026 10:22:11", "SALARY", "CR", "90,000.00", "91000"],
    ]);
    expect(lines.map((l) => [l.date, l.type, l.amount])).toEqual([
      [d(5), "DR", 2000],
      [d(6), "CR", 90000],
    ]);
  });

  it("reads Debit and Credit columns filled with zeros", () => {
    const { lines } = parseStatementRows([
      ["Txn Date", "Remarks", "Debit", "Credit", "Balance"],
      ["7 Apr 2026", "A", "100.00", "0.00", "0"],
      ["8 Apr 2026", "B", "0.00", "200.00", "0"],
    ]);
    expect(lines.map((l) => [l.type, l.amount])).toEqual([["DR", 100], ["CR", 200]]);
  });

  it("reports rows it cannot read and files without a table", () => {
    const { lines, skipped } = parseStatementRows([
      ["Date", "Narration", "Withdrawal", "Deposit"],
      ["31/02/2026", "bad date", "100", ""],
      ["01/04/2026", "bad amount", "abc", ""],
    ]);
    expect(lines).toEqual([]);
    expect(skipped).toEqual([2, 3]);
    expect(() => parseStatementRows([["hello"], ["world"]])).toThrow(/No statement table/);
  });

  it("understands headings, dates and amounts", () => {
    expect(headingOf("Withdrawal Amount (INR )")).toBe("out");
    expect(headingOf("Deposit Amt.")).toBe("in");
    expect(headingOf("Debit/Credit")).toBe("side");
    expect(headingOf("Closing Balance")).toBe("balance");
    expect(headingOf("Chq./Ref.No.")).toBeNull();
    expect(parseBankDate("04/05/2026")).toEqual(new Date(2026, 4, 4));
    expect(parseBankDate("2026-04-09")).toEqual(d(9));
    expect(parseBankDate("total")).toBeNull();
    expect(parseBankAmount("₹ 1,00,000.00 Cr")).toEqual({ value: 100000, side: "CR" });
    expect(parseBankAmount("(250.00)")?.value).toBe(-250);
    expect(parseBankAmount("-")).toBeNull();
  });
});

describe("matching with the books", () => {
  const line = (id: string, day: number, type: "CR" | "DR", amount: number): BankLine => ({
    id, date: d(day), type, amount, description: "",
  });
  const entry = (id: string, day: number, type: "CR" | "DR", amount: number, transacionCategory = "simple") => ({
    id, date: d(day), type, amount, transacionCategory,
  });

  it("sorts lines into matched, missing, extra and mistyped", () => {
    const result = matchStatement(
      [line("a", 1, "DR", 100), line("b", 5, "CR", 5400), line("c", 9, "DR", 70), line("z", 20, "DR", 1)],
      [entry("1", 2, "DR", 100), entry("2", 5, "CR", 4500), entry("3", 12, "DR", 999), entry("o", 1, "CR", 50, "open")]
    );
    expect(result.matched.map((p) => [p.line.id, p.entry.id])).toEqual([["a", "1"]]);
    expect(result.amountDiffers.map((p) => [p.line.id, p.entry.id])).toEqual([["b", "2"]]);
    expect(result.missing.map((l) => l.id)).toEqual(["c", "z"]);
    expect(result.extra.map((e) => e.id)).toEqual(["3"]);
  });

  it("uses each entry once and prefers the closest date", () => {
    const result = matchStatement(
      [line("a", 3, "DR", 100), line("b", 4, "DR", 100), line("c", 5, "DR", 100)],
      [entry("x", 4, "DR", 100), entry("y", 5, "DR", 100)]
    );
    expect(result.matched.map((p) => [p.line.id, p.entry.id])).toEqual([["b", "x"], ["c", "y"]]);
    expect(result.missing.map((l) => l.id)).toEqual(["a"]);
  });

  it("never matches money in with money out or far dates", () => {
    const result = matchStatement([line("a", 1, "DR", 100)], [entry("1", 1, "CR", 100), entry("2", 5, "DR", 100)]);
    expect(result.matched).toEqual([]);
    expect(result.missing).toHaveLength(1);
  });

  it("knows a typing mistake from a different payment", () => {
    expect(looksMistyped(5400, 4500)).toBe(true);
    expect(looksMistyped(500, 5000)).toBe(true);
    expect(looksMistyped(1000, 1005)).toBe(true);
    expect(looksMistyped(1000, 1500)).toBe(false);
    expect(looksMistyped(100, 100)).toBe(false);
  });
});

describe("matching by cheque or UPI number", () => {
  const d2 = (day: number) => new Date(2026, 3, day);
  it("pairs a cheque cleared weeks later by its number", () => {
    const lines: BankLine[] = [
      { id: "a", date: d2(28), type: "DR", amount: 45000, description: "CHQ PAID 004512 MR SHARMA" },
      { id: "b", date: d2(28), type: "DR", amount: 45000, description: "CHQ PAID 004513" },
    ];
    const entries = [
      { id: "1", date: d2(2), type: "DR" as const, amount: 45000, reference: "4512", transacionCategory: "simple" },
      { id: "2", date: d2(27), type: "DR" as const, amount: 45000, transacionCategory: "simple" },
    ];
    const result = matchStatement(lines, entries);
    expect(result.matched.map((p) => [p.line.id, p.entry.id])).toEqual([["a", "1"], ["b", "2"]]);
    expect(result.missing).toEqual([]);
    expect(result.extra).toEqual([]);
  });

  it("ignores references that are too short", async () => {
    const { refKey } = await import("@/core/bank/matchStatement");
    expect(refKey("12")).toBeNull();
    expect(refKey("UPI/4512-x")).toBe("UPI4512X");
  });
});

describe("bank reconciliation statement", () => {
  const at = (day: number) => new Date(2026, 3, day);
  it("explains the gap between books and bank", async () => {
    const { buildBrs } = await import("@/core/bank/brs");
    // Books: opening 10,000; rent 1,000; cheque 3,000 issued on 12th; deposit 2,000 on 29th.
    const entries = [
      { id: "o", date: at(1), type: "CR" as const, amount: 10000, nextBalance: 10000, transacionCategory: "open" },
      { id: "r", date: at(10), type: "DR" as const, amount: 1000, nextBalance: 9000, transacionCategory: "simple" },
      { id: "c", date: at(12), type: "DR" as const, amount: 3000, nextBalance: 6000, transacionCategory: "simple", particular: "Chq to Sharma" },
      { id: "d", date: at(29), type: "CR" as const, amount: 2000, nextBalance: 8000, transacionCategory: "simple" },
      { id: "late", date: at(30), type: "DR" as const, amount: 500, nextBalance: 7500, transacionCategory: "simple" },
    ];
    // Bank: rent paid as 1,000 on 10th, interest 50 credited, charges 20; cheque and deposit not yet through.
    const lines: BankLine[] = [
      { id: "1", date: at(10), type: "DR", amount: 1000, description: "RENT", balance: 9000 },
      { id: "2", date: at(28), type: "CR", amount: 50, description: "INTEREST", balance: 9050 },
      { id: "3", date: at(29), type: "DR", amount: 20, description: "SMS CHARGES", balance: 9030 },
    ];
    const result = matchStatement(lines, entries);
    const brs = buildBrs(lines, entries, result, (entry) => entry.particular ?? "Entry")!;
    expect(brs.bookBalance).toBe(8000);
    expect(brs.notPresented.map((i) => i.amount)).toEqual([3000]);
    expect(brs.notCredited.map((i) => i.amount)).toEqual([2000]);
    expect(brs.bankCredits.map((i) => i.amount)).toEqual([50]);
    expect(brs.bankDebits.map((i) => i.amount)).toEqual([20]);
    expect(brs.workedOut).toBe(9030);
    expect(brs.bankBalance).toBe(9030);
    expect(brs.unexplained).toBe(0);
  });

  it("lists each part with its total, and the parts lead from the books to the bank", async () => {
    const { buildBrs, brsParts } = await import("@/core/bank/brs");
    const entries = [
      { id: "o", date: at(1), type: "CR" as const, amount: 10000, nextBalance: 10000, transacionCategory: "open" },
      { id: "r", date: at(10), type: "DR" as const, amount: 1000, nextBalance: 9000, transacionCategory: "simple" },
      { id: "c", date: at(12), type: "DR" as const, amount: 3000, nextBalance: 6000, transacionCategory: "simple" },
      { id: "d", date: at(27), type: "CR" as const, amount: 2000, nextBalance: 8000, transacionCategory: "simple" },
    ];
    // The bank took 1,005 for the 1,000.
    const lines: BankLine[] = [
      { id: "1", date: at(10), type: "DR", amount: 1005, description: "RENT", balance: 8995 },
      { id: "2", date: at(28), type: "CR", amount: 50, description: "INTEREST", balance: 9045 },
      { id: "3", date: at(29), type: "DR", amount: 20, description: "SMS CHARGES", balance: 9025 },
    ];
    const brs = buildBrs(lines, entries, matchStatement(lines, entries), () => "Entry")!;
    const parts = brsParts(brs);
    expect(parts.map((part) => [part.title.split(":")[0], part.total])).toEqual([
      ["Add", 3000],
      ["Less", -2000],
      ["Add", 50],
      ["Less", -20],
      ["Amount differs (bank − books)", -5],
    ]);
    expect(parts.reduce((total, part) => total + part.total, brs.bookBalance)).toBe(brs.workedOut);
    // Only there the lines go both ways, so each needs its sign.
    expect(parts.map((part) => !!part.bothWays)).toEqual([false, false, false, false, true]);
  });

  it("writes both amounts of a differing line with their paise", async () => {
    const { buildBrs } = await import("@/core/bank/brs");
    const entries = [{ id: "p", date: at(6), type: "DR" as const, amount: 1300, nextBalance: -1300, transacionCategory: "simple" }];
    const lines: BankLine[] = [{ id: "1", date: at(6), type: "DR", amount: 1324.5, description: "PETROL" }];
    const brs = buildBrs(lines, entries, { matched: [], missing: [], extra: [], amountDiffers: [{ line: lines[0], entry: entries[0] }] }, () => "Petrol")!;
    expect(brs.differences[0].text).toBe("Petrol · bank 1,324.50, books 1,300.00");
  });

  it("reads the closing balance from a newest-first statement", async () => {
    const { statementClosing } = await import("@/core/bank/brs");
    expect(
      statementClosing([
        { id: "b", date: at(9), type: "DR", amount: 1, description: "", balance: 99 },
        { id: "a", date: at(2), type: "CR", amount: 100, description: "", balance: 100 },
      ])
    ).toBe(99);
    expect(statementClosing([{ id: "a", date: at(2), type: "CR", amount: 1, description: "" }])).toBeNull();
  });
});

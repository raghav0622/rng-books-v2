import dayjs from "dayjs";
import { describe, expect, it } from "vitest";
import { interestLedger, interestNote, interestOn, lastInterest, otherWay, readInterestNote } from "@/core/interest/interest";

const day = (text: string) => dayjs(text).toDate();
type Row = { id: string; date: Date; type: "CR" | "DR"; amount: number; particular: string | null; primaryBook?: string; secondaryBook?: string };
const row = (date: string, type: "CR" | "DR", amount: number, more: Partial<Row> = {}): Row => ({ id: date + type + amount, date: day(date), type, amount, particular: null, ...more });
/** One lakh given on 1 April, 40,000 of it back on 1 July. */
const given = [row("2024-04-01", "CR", 100000), row("2024-07-01", "DR", 40000)];
const year = { rate: 12, per: "year" as const };
const month = { rate: 2, per: "month" as const };
const plain = (lines: { from: Date; to: Date; days: number; balance: number; interest: number }[]) =>
  lines.map((line) => [dayjs(line.from).format("DD-MM"), dayjs(line.to).format("DD-MM"), line.days, line.balance, line.interest]);

describe("interest on what is owed each day", () => {
  it("is a year's rate over a year of 365 days", () => {
    expect(interestOn(given.slice(0, 1), { from: day("2024-04-01"), to: day("2025-03-31"), ...year }).total).toBe(12000);
  });

  it("follows the balance, line by line", () => {
    const { lines, total, days } = interestOn(given, { from: day("2024-04-01"), to: day("2024-09-30"), ...year });
    expect(plain(lines)).toEqual([
      ["01-04", "30-06", 91, 100000, 2991.78],
      ["01-07", "30-09", 92, 60000, 1814.79],
    ]);
    expect(total).toBe(4806.57);
    expect(days).toBe(183);
  });

  it("begins in the middle with what was owed by then, and stops at the last day", () => {
    const { lines } = interestOn([...given, row("2024-08-10", "DR", 10000)], { from: day("2024-07-15"), to: day("2024-08-09"), ...year });
    expect(plain(lines)).toEqual([["15-07", "09-08", 26, 60000, 512.88]]);
  });

  it("counts whole months for a rate on ₹100 a month, whatever their length", () => {
    const on = (from: string, to: string) => interestOn(given.slice(0, 1), { from: day(from), to: day(to), ...month }).total;
    expect(on("2024-04-01", "2024-06-30")).toBe(6000);
    expect(on("2025-02-01", "2025-02-28")).toBe(2000);
    expect(on("2024-07-01", "2024-07-31")).toBe(2000);
    expect(on("2024-05-15", "2024-06-14")).toBe(2000);
    expect(on("2024-04-01", "2024-04-15")).toBe(1000);
  });

  it("adds the entries of one day together and leaves out days on which nothing is owed", () => {
    const rows = [row("2024-04-01", "CR", 5000), row("2024-04-01", "CR", 5000), row("2024-04-11", "DR", 10000), row("2024-04-21", "CR", 3650)];
    const { lines, days } = interestOn(rows, { from: day("2024-04-01"), to: day("2024-04-30"), ...year });
    expect(plain(lines)).toEqual([
      ["01-04", "10-04", 10, 10000, 32.88],
      ["21-04", "30-04", 10, 3650, 12],
    ]);
    expect(days).toBe(20);
  });

  it("is below zero on a loan taken: you pay it", () => {
    expect(interestOn([row("2024-04-01", "DR", 100000)], { from: day("2024-04-01"), to: day("2024-04-30"), ...month }).total).toBe(-2000);
  });

  it("can leave out interest that was added before", () => {
    const rows = [given[0], row("2024-05-01", "CR", 2000, { secondaryBook: "interest" })];
    const range = { from: day("2024-05-01"), to: day("2024-05-31"), ...month };
    expect(interestOn(rows, range).total).toBe(2040);
    expect(interestOn(rows, { ...range, without: (one) => one.secondaryBook === "interest" }).total).toBe(2000);
  });

  it("is nothing when the days are the wrong way round", () => {
    expect(interestOn(given, { from: day("2024-05-02"), to: day("2024-05-01"), ...year })).toEqual({ lines: [], total: 0, days: 0 });
  });
});

it("says a rate the other way too, so that a wrong choice shows", () => {
  expect(otherWay({ rate: 1.5, per: "month" })).toBe("= 18% a year");
  expect(otherWay({ rate: 12, per: "year" })).toBe("= ₹1 on 100 a month");
  expect(otherWay({ rate: 9.5, per: "year" })).toBe("= ₹0.79 on 100 a month");
  expect(otherWay({ rate: 0, per: "year" })).toBeNull();
});

describe("the narration remembers the rate and the days", () => {
  const made = { from: day("2024-04-01"), to: day("2024-06-30") };

  it("says them and reads them again", () => {
    expect(interestNote({ ...made, ...year })).toBe("Interest @ 12% a year, 01-04-24 to 30-06-24");
    expect(interestNote({ ...made, ...month })).toBe("Interest @ ₹2 on 100 a month, 01-04-24 to 30-06-24");
    expect(readInterestNote(interestNote({ ...made, ...year }))).toEqual({ ...made, ...year });
    expect(readInterestNote(interestNote({ ...made, rate: 1.5, per: "month" }))).toEqual({ ...made, rate: 1.5, per: "month" });
    expect(readInterestNote("Interest received for June")).toBeNull();
    expect(readInterestNote(null)).toBeNull();
  });

  it("finds the last one of a book", () => {
    const rows = [
      row("2024-06-30", "CR", 3000, { particular: "Interest @ 12% a year, 01-04-24 to 30-06-24", primaryBook: "ravi", secondaryBook: "got" }),
      row("2024-09-30", "CR", 3100, { particular: "Interest @ 13% a year, 01-07-24 to 30-09-24 (rate changed)", primaryBook: "ravi", secondaryBook: "got" }),
      row("2024-10-05", "DR", 6100, { particular: "Paid", primaryBook: "bank", secondaryBook: "ravi" }),
    ];
    expect(lastInterest(rows, "ravi")).toEqual({ rate: 13, per: "year", from: day("2024-07-01"), to: day("2024-09-30"), ledger: "got" });
    expect(lastInterest(rows.slice(2), "ravi")).toBeNull();
  });
});

describe("the ledger for the interest", () => {
  const [bank, got, car, home, paid] = [["Bank Interest", "income"], ["Interest received", "income"], ["Interest on Car Loan", "expense"], ["Interest on Home Loan", "expense"], ["Interest paid", "expense"]].map(
    ([name, kind]) => ({ id: name, name, kind })
  );
  const pick = (name: string, get: boolean, ledgers: (typeof bank)[]) => interestLedger(ledgers, { name, get })?.name;

  it("is the one that names the same loan", () => {
    expect(pick("HDFC Car Loan", false, [paid, home, car])).toBe("Interest on Car Loan");
    expect(pick("SBI Home Loan 2", false, [car, home])).toBe("Interest on Home Loan");
    expect(pick("SBI FD 2 years", true, [got, bank])).toBe("Bank Interest");
  });

  it("is else one for any loan, an income when you get it and an expense when you pay it", () => {
    expect(pick("Ravi", true, [bank, paid, got])).toBe("Interest received");
    expect(pick("Manoj Bhaiya", false, [car, got, paid])).toBe("Interest paid");
  });

  it("is not guessed when there is only one for something else", () => {
    expect(pick("Manoj Bhaiya", false, [car, got])).toBeUndefined();
    expect(pick("Ravi", true, [bank, paid])).toBeUndefined();
    expect(pick("Ravi", true, [{ id: "r", name: "Rent", kind: "income" }])).toBeUndefined();
  });
});

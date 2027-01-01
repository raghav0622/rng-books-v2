import { describe, expect, it } from "vitest";
import {
  entryInPeriod,
  filterBookEntries,
  fyPeriodChips,
  openingBeforePeriod,
  periodBounds,
  periodDebitCredit,
} from "@/core/book/periodFilter";
import type { BookEntry } from "@/core/voucher/_schema";

const fyStart = new Date(2024, 3, 1);
const fyEnd = new Date(2025, 2, 31);

function entry(id: string, date: Date, type: "CR" | "DR", amount: number): BookEntry {
  return {
    id,
    date,
    amount,
    type,
    particular: id,
    primaryBook: "b1",
    primaryBookType: "account-book",
    secondaryBook: "b2",
    secondaryBookType: "ledger-book",
    transacionCategory: "simple",
    prevBalance: 0,
    nextBalance: type === "CR" ? amount : -amount,
    serial: 1,
  };
}

describe("periodFilter", () => {
  it("builds FY chips with Indian FY months Apr–Mar", () => {
    const chips = fyPeriodChips("2024-25", fyStart, fyEnd);
    expect(chips.map((chip) => chip.id)).toEqual([
      "fy",
      "q1",
      "q2",
      "q3",
      "q4",
      "2024-04",
      "2024-05",
      "2024-06",
      "2024-07",
      "2024-08",
      "2024-09",
      "2024-10",
      "2024-11",
      "2024-12",
      "2025-01",
      "2025-02",
      "2025-03",
    ]);
  });

  it("maps quarters to Apr–Mar slices", () => {
    const q1 = periodBounds({ kind: "quarter", id: "q1" }, fyStart, fyEnd);
    expect(q1.start.format("YYYY-MM-DD")).toBe("2024-04-01");
    expect(q1.end.format("YYYY-MM-DD")).toBe("2024-06-30");

    const q4 = periodBounds({ kind: "quarter", id: "q4" }, fyStart, fyEnd);
    expect(q4.start.format("YYYY-MM-DD")).toBe("2025-01-01");
    expect(q4.end.format("YYYY-MM-DD")).toBe("2025-03-31");
  });

  it("bounds a calendar month chip", () => {
    const july = periodBounds({ kind: "month", id: "2024-07" }, fyStart, fyEnd);
    expect(july.start.format("YYYY-MM-DD")).toBe("2024-07-01");
    expect(july.end.format("YYYY-MM-DD")).toBe("2024-07-31");
  });

  it("filters entries with entryInPeriod and filterBookEntries", () => {
    const rows = [
      entry("a", new Date(2024, 3, 15), "CR", 100),
      entry("b", new Date(2024, 6, 1), "DR", 50),
      entry("c", new Date(2025, 0, 10), "CR", 25),
    ];
    const q1 = { kind: "quarter" as const, id: "q1" as const };
    expect(rows.filter((row) => entryInPeriod(row, q1, fyStart, fyEnd)).map((r) => r.id)).toEqual([
      "a",
    ]);
    expect(filterBookEntries(rows, { kind: "fy", id: "fy" }, fyStart, fyEnd)).toHaveLength(3);
    expect(
      filterBookEntries(rows, { kind: "month", id: "2024-07" }, fyStart, fyEnd).map((r) => r.id)
    ).toEqual(["b"]);
  });

  it("sums period debit, credit, and balance, and counts each side on its own", () => {
    const totals = periodDebitCredit([
      entry("a", new Date(2024, 4, 1), "CR", 200),
      entry("b", new Date(2024, 4, 2), "DR", 80),
      entry("c", new Date(2024, 4, 3), "DR", 20),
    ]);
    expect(totals).toEqual({ debit: 100, credit: 200, balance: 100, debits: 2, credits: 1 });
  });

  it("maps Q2–Q4 to Jul–Mar calendar slices", () => {
    expect(periodBounds({ kind: "quarter", id: "q2" }, fyStart, fyEnd).start.format("YYYY-MM-DD")).toBe(
      "2024-07-01"
    );
    expect(periodBounds({ kind: "quarter", id: "q2" }, fyStart, fyEnd).end.format("YYYY-MM-DD")).toBe(
      "2024-09-30"
    );
    expect(periodBounds({ kind: "quarter", id: "q3" }, fyStart, fyEnd).start.format("YYYY-MM-DD")).toBe(
      "2024-10-01"
    );
    expect(periodBounds({ kind: "quarter", id: "q3" }, fyStart, fyEnd).end.format("YYYY-MM-DD")).toBe(
      "2024-12-31"
    );
  });

  it("includes boundary dates at period edges", () => {
    const q1 = { kind: "quarter" as const, id: "q1" as const };
    const start = entry("start", new Date(2024, 3, 1), "CR", 1);
    const end = entry("end", new Date(2024, 5, 30), "DR", 1);
    const outside = entry("out", new Date(2024, 6, 1), "CR", 1);
    expect(entryInPeriod(start, q1, fyStart, fyEnd)).toBe(true);
    expect(entryInPeriod(end, q1, fyStart, fyEnd)).toBe(true);
    expect(entryInPeriod(outside, q1, fyStart, fyEnd)).toBe(false);

    const fy = { kind: "fy" as const, id: "fy" as const };
    expect(entryInPeriod(entry("mar", new Date(2025, 2, 31), "CR", 1), fy, fyStart, fyEnd)).toBe(
      true
    );
    expect(entryInPeriod(entry("apr", new Date(2024, 3, 1), "CR", 1), fy, fyStart, fyEnd)).toBe(
      true
    );
  });

  it("generates twelve month chips between Apr and Mar", () => {
    const chips = fyPeriodChips("2024-25", fyStart, fyEnd);
    const months = chips.filter((chip) => chip.period.kind === "month");
    expect(months).toHaveLength(12);
    expect(months[0].id).toBe("2024-04");
    expect(months[months.length - 1].id).toBe("2025-03");
  });

  it("openingBeforePeriod uses prevBalance when the first row is inside the period", () => {
    const rows = [
      { ...entry("inside", new Date(2024, 3, 15), "CR", 50), prevBalance: 0, nextBalance: 50, serial: 1 },
    ];
    expect(openingBeforePeriod(rows, { kind: "month", id: "2024-04" }, fyStart, fyEnd)).toBe(0);
  });

  it("openingBeforePeriod uses last nextBalance before the window", () => {
    const rows = [
      { ...entry("a", new Date(2024, 3, 1), "CR", 100), prevBalance: 0, nextBalance: 100, serial: 1 },
      { ...entry("b", new Date(2024, 6, 1), "DR", 40), prevBalance: 100, nextBalance: 60, serial: 2 },
      { ...entry("c", new Date(2025, 0, 1), "CR", 10), prevBalance: 60, nextBalance: 70, serial: 3 },
    ];
    expect(openingBeforePeriod(rows, { kind: "fy", id: "fy" }, fyStart, fyEnd)).toBe(0);
    expect(
      openingBeforePeriod(rows, { kind: "month", id: "2024-07" }, fyStart, fyEnd)
    ).toBe(100);
    expect(
      openingBeforePeriod(rows, { kind: "month", id: "2025-01" }, fyStart, fyEnd)
    ).toBe(60);
  });

  it("counts the opening balance entry as the Opening, not a debit", () => {
    const rows = [
      { ...entry("open", new Date(2024, 3, 1), "CR", 1246), transacionCategory: "open" as const, prevBalance: 0, nextBalance: 1246, serial: 1 },
      { ...entry("bread", new Date(2024, 3, 1), "DR", 110), prevBalance: 1246, nextBalance: 1136, serial: 2 },
      { ...entry("fees", new Date(2024, 3, 17), "CR", 500), prevBalance: 1136, nextBalance: 1636, serial: 3 },
    ] as BookEntry[];
    expect(openingBeforePeriod(rows, { kind: "fy", id: "fy" }, fyStart, fyEnd)).toBe(1246);
    expect(openingBeforePeriod(rows, { kind: "quarter", id: "q1" }, fyStart, fyEnd)).toBe(1246);
    expect(openingBeforePeriod(rows, { kind: "month", id: "2024-05" }, fyStart, fyEnd)).toBe(1636);
    const totals = periodDebitCredit(rows);
    expect(totals).toEqual({ debit: 110, credit: 500, balance: 390, debits: 1, credits: 1 });
    // Opening + credit − debit = closing.
    expect(1246 + totals.balance).toBe(rows[2].nextBalance);
  });
});

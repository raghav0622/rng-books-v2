import { describe, expect, it } from "vitest";
import { InsightBook, compareYears, comparisonDates, monthlyFlow, movement } from "@/core/insights/monthly";
import { fitWithin } from "@/core/bills/shrinkImage";

const line = (
  month: number,
  type: "CR" | "DR",
  amount: number,
  primaryBook: string,
  secondaryBook?: string,
  transacionCategory = "simple"
) => ({ date: new Date(2026, month - 1, 10), type, amount, primaryBook, secondaryBook, transacionCategory });
const book = (id: string, transactions: InsightBook["transactions"], name = id): InsightBook => ({
  id, name, group: "g", transactions,
});

const months = [
  { key: "2026-04", label: "Apr 2026" },
  { key: "2026-05", label: "May 2026" },
];

describe("monthly flow", () => {
  const bank = book("bank", [
    line(4, "CR", 9999, "bank", undefined, "open"),
    line(4, "CR", 1000, "bank", "sales"),
    line(4, "DR", 300, "bank", "cash"),
    line(5, "DR", 0.1, "bank", "rent"),
    line(5, "DR", 0.2, "bank", "rent"),
  ]);
  const cash = book("cash", [line(4, "CR", 300, "cash", "bank"), line(4, "DR", 50, "cash", "tea")]);

  it("leaves out opening balances and moves between own accounts", () => {
    expect(monthlyFlow([bank, cash], months)).toEqual([
      { key: "2026-04", label: "Apr 2026", in: 1000, out: 50, net: 950 },
      { key: "2026-05", label: "May 2026", in: 0, out: 0.3, net: -0.3 },
    ]);
  });

  it("shows one account with its transfers", () => {
    expect(monthlyFlow([bank, cash], months, "cash")[0]).toMatchObject({ in: 300, out: 50, net: 250 });
  });
});

describe("year comparison", () => {
  it("compares by id, then name, and keeps books only last year had", () => {
    const rows = compareYears(
      [
        book("rent", [line(4, "DR", 500, "bank", "rent"), line(4, "DR", 900, "rent", undefined, "open")]),
        book("new-tea", [line(4, "DR", 20, "bank", "new-tea")], "Tea "),
        book("quiet", []),
      ],
      [
        book("rent", [line(4, "DR", 200, "bank", "rent")]),
        book("old-tea", [line(4, "DR", 50, "bank", "old-tea")], "tea"),
        book("gone", [line(4, "CR", 10, "bank", "gone")]),
      ]
    );
    expect(rows.map((r) => [r.id, r.now, r.before, r.change])).toEqual([
      ["rent", -500, -200, -300],
      ["new-tea", -20, -50, 30],
      ["gone", 0, 10, -10],
    ]);
  });

  it("stops at the chosen day", () => {
    const rent = book("r", [line(4, "DR", 5, "b", "r"), line(5, "DR", 7, "b", "r")]);
    expect(movement(rent, new Date(2026, 3, 10))).toBe(-5);
    expect(movement(rent)).toBe(-12);
  });

  it("uses the same days only while the year is running", () => {
    const [start, end] = [new Date(2026, 3, 1), new Date(2027, 2, 31)];
    const dates = comparisonDates(start, end, new Date(2026, 11, 20));
    expect(dates?.before).toEqual(new Date(2025, 11, 20));
    expect(comparisonDates(start, end, new Date(2027, 5, 1))).toBeNull();
  });
});

describe("bill photos", () => {
  it("shrinks big photos and never enlarges small ones", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(300, 200)).toEqual({ width: 300, height: 200 });
  });
});

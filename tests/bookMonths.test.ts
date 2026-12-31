import { describe, expect, it } from "vitest";
import { bookMonths, periodWords, quartersOf } from "@/core/book/bookMonths";
import { summarySides } from "@/core/report-pdf/bookSummary";

const months = ["2026-04", "2026-05", "2026-06", "2026-07"].map((key) => ({ key, label: key }));

/** A book as it is kept: every entry knows the balance after it. */
function entries(...rows: [date: string, type: "CR" | "DR", amount: number, category?: string][]) {
  let balance = 0;
  return rows.map(([date, type, amount, transacionCategory = "simple"]) => {
    balance += type === "CR" ? amount : -amount;
    return { date: new Date(date + "T00:00:00"), type, amount, transacionCategory, nextBalance: balance };
  }) as never[];
}

describe("the months of a book", () => {
  it("adds up what came in and what went out, and says what each month ended with", () => {
    const rows = bookMonths(entries(["2026-04-01", "CR", 1000, "open"], ["2026-04-09", "DR", 300.1], ["2026-04-30", "CR", 0.2], ["2026-06-02", "DR", 900]), months);
    expect(rows).toEqual([
      { key: "2026-04", label: "2026-04", in: 0.2, out: 300.1, closing: 700.1 },
      { key: "2026-05", label: "2026-05", in: 0, out: 0, closing: 700.1 },
      { key: "2026-06", label: "2026-06", in: 0, out: 900, closing: -199.9 },
      // Nothing is entered this late in the year yet.
      { key: "2026-07", label: "2026-07", in: 0, out: 0, closing: null },
    ]);
  });

  it("has nothing to say for a book without entries", () => {
    expect(bookMonths([], months).every((row) => !row.in && !row.out && row.closing === null)).toBe(true);
  });

  it("puts the months into the quarters of the Indian year, also when a year begins later", () => {
    const short = (keys: string[]) => quartersOf(keys.map((key) => ({ key }))).map(({ id, months }) => [id, months.map((month) => month.key.slice(5)).join(" ")]);
    expect(short(["2026-04", "2026-05", "2026-06", "2026-07", "2027-01", "2027-03"])).toEqual([["q1", "04 05 06"], ["q2", "07"], ["q4", "01 03"]]);
    expect(short(["2026-08", "2026-09", "2026-10"])).toEqual([["q2", "08 09"], ["q3", "10"]]);
  });

  it("names the time that was chosen", () => {
    expect(periodWords({ kind: "month", id: "2026-06" })).toBe("June");
    expect(periodWords({ kind: "quarter", id: "q4" })).toBe("Jan to Mar");
    expect(periodWords({ kind: "fy", id: "fy" })).toBe("");
  });
});

describe("the summary of a book on its page", () => {
  it("gives cards: the name alone, and which book it is", () => {
    const entry = (other: string, amount: number) => ({ primaryBook: "bank", primaryBookType: "account-book", secondaryBook: other, secondaryBookType: "ledger-book", transacionCategory: "simple", type: "DR", amount, date: new Date(2026, 3, 5) });
    const sides = summarySides({
      bookId: "bank", kind: "account", opening: 100, closing: 40, asCards: true,
      names: new Map([["food", "Food"]]),
      entries: [entry("food", 50), entry("gone", 10)] as never,
    });
    expect(sides.left).toEqual([{ name: "Opening balance", balance: 100, bold: true }]);
    expect(sides.right).toEqual([
      { name: "Food", balance: 50, book: "food" },
      { name: "Other", balance: 10 },
      { name: "Closing balance", balance: 40, bold: true },
    ]);
  });
});

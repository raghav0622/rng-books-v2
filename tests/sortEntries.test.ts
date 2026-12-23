import { describe, expect, it } from "vitest";
import { SERIAL_ORDER, sortEntries } from "@/core/book/sortEntries";

const row = (serial: number, type: "CR" | "DR", amount: number, day: number, nextBalance: number) =>
  ({ id: "e" + serial, serial, type, amount, nextBalance, date: new Date(2026, 10, day), secondaryBook: "b" + serial }) as never;
const rows = [row(1, "CR", 272, 1, 900), row(2, "DR", 702, 1, 198), row(3, "CR", 45000, 2, 45198), row(4, "DR", 50, 3, -20)];
const options = { drType: "CR" as const, otherBook: (r: { serial: number }) => ["IOB Int.", "Car", "Fees", "Home"][r.serial - 1] };
const by = (key: string, dir: string) => sortEntries(rows, { key, dir } as never, options as never).map((r) => r.serial);

describe("sorting a book's entries", () => {
  it("keeps the stored order by serial", () => {
    expect(sortEntries(rows, SERIAL_ORDER, options as never)).toBe(rows);
    expect(by("serial", "desc")).toEqual([4, 3, 2, 1]);
  });
  it("sorts one side's amounts and puts the other side last, both ways", () => {
    expect(by("dr", "desc")).toEqual([3, 1, 2, 4]);
    expect(by("dr", "asc")).toEqual([1, 3, 2, 4]);
    expect(by("cr", "asc")).toEqual([4, 2, 1, 3]);
  });
  it("sorts by date, book and balance; same day keeps its order", () => {
    expect(by("date", "desc")).toEqual([4, 3, 1, 2]);
    expect(by("book", "asc")).toEqual([2, 3, 4, 1]);
    expect(by("balance", "asc")).toEqual([4, 2, 1, 3]);
  });
});

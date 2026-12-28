import { describe, expect, it } from "vitest";
import { daySections, entryTone, sidesOf } from "@/core/voucher/dayBook";

const account = (id: string) => ({ id, type: "account-book" as const });
const ledger = (id: string) => ({ id, type: "ledger-book" as const });
type Side = { id: string; type: "account-book" | "ledger-book" | "capital" };
const entry = (type: "CR" | "DR", first: Side, second?: Side) => ({
  type,
  primaryBook: first.id,
  primaryBookType: first.type,
  secondaryBook: second?.id,
  secondaryBookType: second?.type,
});

describe("the two sides of an entry", () => {
  it("has the account that gets money on the Dr side", () => {
    expect(sidesOf(entry("CR", account("sbi"), ledger("fees")))).toEqual({ debit: account("sbi"), credit: ledger("fees") });
    expect(sidesOf(entry("DR", account("sbi"), ledger("rent")))).toEqual({ debit: ledger("rent"), credit: account("sbi") });
    expect(sidesOf(entry("CR", ledger("fees"), account("sbi")))).toEqual({ debit: account("sbi"), credit: ledger("fees") });
    expect(sidesOf(entry("DR", account("cash"), account("sbi")))).toEqual({ debit: account("sbi"), credit: account("cash") });
  });

  it("knows one side of an opening balance", () => {
    expect(sidesOf(entry("CR", account("sbi")))).toEqual({ debit: account("sbi"), credit: undefined });
    expect(sidesOf(entry("CR", { id: "capital-account", type: "capital" }))).toEqual({ debit: undefined, credit: { id: "capital-account", type: "capital" } });
    expect(sidesOf(entry("DR", ledger("drawings")))).toEqual({ debit: ledger("drawings"), credit: undefined });
  });
});

describe("what an entry did", () => {
  it("brought money in, took it out, or only moved it", () => {
    expect(entryTone(entry("CR", account("sbi"), ledger("fees")))).toBe(1);
    expect(entryTone(entry("DR", ledger("rent"), account("sbi")))).toBe(-1);
    expect(entryTone(entry("CR", account("sbi"), account("cash")))).toBe(0);
    expect(entryTone(entry("DR", ledger("a"), ledger("b")))).toBe(0);
    expect(entryTone(entry("DR", account("od")))).toBe(-1);
  });
});

describe("the parts of the day book", () => {
  const row = (id: string, month: number, day: number, category = "simple") => ({ id, date: new Date(month < 3 ? 2027 : 2026, month, day), transacionCategory: category });
  const names = (rows: ReturnType<typeof row>[], order: "asc" | "desc" | null) => daySections(rows, order).map((part) => [part.title, part.rows.map((one) => one.id).join("")]);

  it("has the opening balances first, then month after month", () => {
    const rows = [row("a", 3, 1), row("o", 3, 1, "open"), row("b", 3, 9), row("p", 3, 1, "open"), row("c", 4, 2), row("d", 0, 5)];
    expect(names(rows, "asc")).toEqual([["Opening balances", "op"], ["April 2026", "ab"], ["May 2026", "c"], ["January 2027", "d"]]);
  });

  it("has them last when the newest come first", () => {
    const rows = [row("d", 0, 5), row("c", 4, 2), row("b", 3, 9), row("o", 3, 1, "open")];
    expect(names(rows, "desc")).toEqual([["January 2027", "d"], ["May 2026", "c"], ["April 2026", "b"], ["Opening balances", "o"]]);
  });

  it("is one part in any other order", () => {
    const rows = [row("c", 4, 2), row("o", 3, 1, "open"), row("b", 3, 9)];
    expect(names(rows, null)).toEqual([["", "cob"]]);
    expect(names([], null)).toEqual([]);
    expect(names([], "asc")).toEqual([]);
  });

  it("is not cut into months that hold next to nothing", () => {
    // Rent once a month: nine headings with one card under each would say less than nine cards.
    const rent = [3, 4, 5, 6].map((month) => row(String(month), month, 5));
    const months = (rows: ReturnType<typeof row>[]) => daySections(rows, "asc", 3).map((part) => [part.title, part.rows.length]);
    expect(months(rent)).toEqual([["", 4]]);
    expect(months([row("o", 3, 1, "open"), ...rent])).toEqual([["Opening balances", 1], ["", 4]]);
    // A month alone, however little is in it, says when it was.
    expect(months(rent.slice(0, 1))).toEqual([["April 2026", 1]]);
    const full = [1, 2, 3, 4].flatMap((day) => [row("a" + day, 3, day), row("b" + day, 4, day)]).sort((a, b) => a.date.getTime() - b.date.getTime());
    expect(months([...full, row("c", 5, 1)])).toEqual([["April 2026", 4], ["May 2026", 4], ["June 2026", 1]]);
  });
});

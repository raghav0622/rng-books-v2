import { expect, it } from "vitest";
import { booksCards, masonry } from "@/core/book/masonry";

it("puts each card under the shortest column", () => {
  expect(masonry([5, 2, 3, 4, 1], 3, (n) => n)).toEqual([[5], [2, 4], [3, 1]]);
  expect(masonry([1, 2], 0, (n) => n)).toEqual([[1, 2]]);
});

it("keeps a group with all its books in one card, empty groups last together", () => {
  const g = (id: string, depth: number, books: number) => ({ type: "group", id, depth, books });
  const b = (id: string, depth: number) => ({ type: "book", id, depth });
  const rows = [g("Bank", 0, 2), b("IOB", 1), g("OD", 1, 1), b("BOB", 2), g("Taxes", 0, 0), g("Cash", 0, 1), b("Cash A", 1), b("Atal", 0)];
  expect(booksCards(rows as never).map((c) => [c.kind, c.rows.map((r) => r.id)])).toEqual([
    ["group", ["Bank", "IOB", "OD", "BOB"]],
    ["group", ["Cash", "Cash A"]],
    ["loose", ["Atal"]],
    ["empty", ["Taxes"]],
  ]);
});

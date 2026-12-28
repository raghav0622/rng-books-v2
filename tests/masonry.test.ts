import { describe, expect, it } from "vitest";
import { booksBlocks, type BooksNode, type BooksTableRow } from "@/core/book/bookTableRows";
import { masonry, settle } from "@/core/book/masonry";

it("puts each next card under the shortest column, in order", () => {
  expect(masonry([5, 2, 3, 4, 1], 3, (n) => n)).toEqual([[5], [2, 4], [3, 1]]);
  expect(masonry([1, 2], 0, (n) => n)).toEqual([[1, 2]]);
});

describe("cards that stay in their column", () => {
  const card = (id: string, height: number) => ({ id, height });
  const ids = (columns: { id: string }[][]) => columns.map((column) => column.map((one) => one.id).join(""));

  it("puts them as masonry does at first", () => {
    expect(ids(settle([card("a", 5), card("b", 2), card("c", 3), card("d", 4), card("e", 1)], 3, new Map()))).toEqual(["a", "bd", "ce"]);
  });

  it("leaves the others where they are when one grows, goes or comes", () => {
    const places = new Map<string, number>();
    settle([card("a", 5), card("b", 2), card("c", 3), card("d", 4)], 2, places);
    expect(ids(settle([card("a", 5), card("b", 20), card("c", 3), card("d", 4)], 2, places))).toEqual(["ad", "bc"]);
    expect(ids(settle([card("b", 2), card("c", 3), card("d", 4)], 2, places))).toEqual(["d", "bc"]);
    expect(ids(settle([card("b", 2), card("n", 1), card("c", 3), card("d", 4)], 2, places))).toEqual(["nd", "bc"]);
  });

  it("finds new places when there are fewer columns", () => {
    const places = new Map([["a", 0], ["b", 2], ["c", 1]]);
    expect(ids(settle([card("a", 1), card("b", 1), card("c", 1)], 1, places))).toEqual(["abc"]);
  });
});

describe("the blocks of the books' page", () => {
  const group = (id: string, depth = 0, books = 1): BooksTableRow => ({ type: "group", id, name: id, depth, balance: 0, books, open: true });
  const book = (id: string, depth = 0): BooksTableRow => ({ type: "book", id, name: id, depth, balance: 0, entries: 0, last: null });
  const said = (nodes: BooksNode[]): unknown[] => nodes.map((node) => (node.inside.length ? [node.id, said(node.inside)] : node.id));

  it("has one for each group, with its books and the groups inside it", () => {
    const { groups, loose, empty } = booksBlocks([group("Banks", 0, 3), group("Abroad", 1), book("Citi", 2), book("HDFC", 1), book("SBI", 1), group("Cash"), book("Till", 1)]);
    expect(said(groups)).toEqual([["Banks", [["Abroad", ["Citi"]], "HDFC", "SBI"]], ["Cash", ["Till"]]]);
    expect(loose).toEqual([]);
    expect(empty).toEqual([]);
  });

  it("keeps books outside any group, and groups without books, apart", () => {
    const { groups, loose, empty } = booksBlocks([group("Old", 0, 0), group("Older", 1, 0), group("Cash"), book("Till", 1), book("Suspense"), book("Round off")]);
    expect(said(groups)).toEqual([["Cash", ["Till"]]]);
    expect(said(loose)).toEqual(["Suspense", "Round off"]);
    expect(empty.map((node) => node.id)).toEqual(["Old", "Older"]);
  });

  it("shows a closed group without what is in it", () => {
    expect(said(booksBlocks([group("Banks", 0, 3), group("Cash"), book("Till", 1)]).groups)).toEqual(["Banks", ["Cash", ["Till"]]]);
  });
});

import type { BooksTableRow } from "./bookTableRows";

export type BooksCard = { id: string; kind: "group" | "loose" | "empty"; rows: BooksTableRow[] };

/**
 * Cuts the list into cards: one for each top group with everything in it, one
 * for books outside any group, and one last for all groups with no books.
 */
export function booksCards(rows: BooksTableRow[]): BooksCard[] {
  const cards: BooksCard[] = [];
  const loose: BooksCard = { id: "loose", kind: "loose", rows: [] };
  const empty: BooksCard = { id: "empty", kind: "empty", rows: [] };
  let into = loose;
  rows.forEach((row) => {
    if (row.depth === 0) {
      if (row.type === "book") into = loose;
      else if (!row.books) into = empty;
      else cards.push((into = { id: row.id, kind: "group", rows: [] }));
    }
    into.rows.push(row);
  });
  return [...cards, loose, empty].filter((card) => card.rows.length);
}

/** Pinterest's way: each card, in order, goes under the column that is shortest so far. */
export function masonry<T>(items: T[], columns: number, heightOf: (item: T) => number): T[][] {
  const out = Array.from({ length: Math.max(1, columns) }, () => ({ height: 0, items: [] as T[] }));
  items.forEach((item) => {
    const shortest = out.reduce((best, column) => (column.height < best.height ? column : best));
    shortest.items.push(item);
    shortest.height += heightOf(item);
  });
  return out.map((column) => column.items);
}

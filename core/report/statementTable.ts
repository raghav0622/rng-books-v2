import type { Group } from "../group/_schema";
import { figureWidth, longestWord, textWidth } from "../group/measure";
import type { HeightAt } from "../group/pack";
import { type BookKind, crThenDr } from "../utils/drcr";
import { sectionLines, type StatementItem } from "./statementGroups";
import { type statementSides, statementSides as sidesOf } from "./statementSides";

/**
 * A line of a statement's table. `own` is no book: the capital, or what is
 * carried over. After a `head`, which is a group, come its books, each a
 * `book`. A `line` is a book without a group, or a group that is one line.
 */
export type TableRow = { id: string; name: string; value: number; kind: "own" | "head" | "book" | "line"; item?: StatementItem };

export type Table = {
  /** Cr on the left, Dr on the right. */
  sides: [left: TableRow[], right: TableRow[]];
  /** What each side comes to, for the line that is ruled off. */
  totals?: [left: number, right: number];
  /** Of a group's own table: what it comes to, and how many books are in it. */
  net?: number;
  books?: number;
};

type Sides = ReturnType<typeof statementSides>;
/** As in the report: what is nil has no line. */
const some = ({ balance }: { balance: number }) => Math.abs(balance) > 0.004;

/** One side of a statement, line by line as the report has it. */
export function tableRows({ sections, extra, forward }: Sides["dr"]): TableRow[] {
  const own = (id: string, { name, balance }: { name: string; balance: number }): TableRow => ({ id, name, value: balance, kind: "own" });
  const of = (item: StatementItem, kind: TableRow["kind"]): TableRow => ({ id: item.id, name: item.name, value: item.balance, kind, item });
  return [
    ...extra.map((line) => own("extra", line)),
    ...sections.flatMap((section): TableRow[] => {
      if (section.type === "line") return some(section.item) ? [of(section.item, "line")] : [];
      const books = section.items.filter(some).map((item) => of(item, "book"));
      return books.length ? [{ ...of(section.group as unknown as StatementItem, "head"), value: section.total }, ...books] : [];
    }),
    ...(forward ? [own("forward", forward)] : []),
  ];
}

export const statementTable = ({ dr, cr, total }: Sides, kind: BookKind): Table => ({ sides: crThenDr(tableRows(dr), tableRows(cr), kind), totals: crThenDr(-total, total, kind) });

/** A group that is one line on the statement, here with every book in it. */
export function groupTable(group: Group): Table {
  const { dr, cr, net } = sidesOf({ watch: (group.watch ?? []) as unknown as StatementItem[], allBooks: true });
  const [left, right] = crThenDr(dr, cr, group.type === "Account" ? "account" : "ledger");
  const books = [left, right].map((half) => sectionLines(half.sections).filter(some).length);
  // One amount on each side is its own total.
  const totals = books[0] && books[1] && books[0] + books[1] > 2;
  return { sides: [tableRows(left), tableRows(right)], totals: totals ? [left.total, right.total] : undefined, net, books: books[0] + books[1] };
}

/** The measures of a table on phones and on wide screens. What `StatementTables.tsx` shows and what is reckoned here come from the same numbers. */
export const TABLE = {
  phone: { size: 13.5, narrow: 0.86, row: 30, padX: 7, padY: 4, indent: 8, least: 180, alone: 165, side: 150, head: 27, title: 35, foot: 35 },
  wide: { size: 14.5, narrow: 0.9, row: 28, padX: 10, padY: 3.5, indent: 14, least: 180, alone: 190, side: 180, head: 29, title: 36, foot: 37 },
};
export const LINE_HEIGHT = 1.2;
/** Between a name and its amount. */
export const NAME_GAP = 8;
/** A list of a statement is not narrower than this on a wide screen: there it does not need to be. */
const LEAST_LIST = 240;
/** From this width on the books' amounts stand inside the subtotals, as in the report. */
const INSET_FROM = 330;
/** Less than this for a name is no name. */
const LEAST_NAME = 40;
/** The last line of a group's table. */
export const NET = "Net balance";
export const FOOT_SIZE = 1.05;

const sizeOf = (phone: boolean) => (phone ? TABLE.phone : TABLE.wide);

/** How far the amounts of the books stand inside those of their groups. */
export function insetOf(rows: TableRow[], width: number, phone: boolean) {
  if (width < INSET_FROM || !rows.some((row) => row.kind === "book")) return 0;
  const { size } = sizeOf(phone);
  return Math.ceil(Math.max(...rows.map((row) => (row.kind === "book" ? 0 : figureWidth(row.value, size))))) + 14;
}

function rowHeight(row: TableRow, width: number, inset: number, phone: boolean) {
  const { size, narrow, row: least, padX, padY, indent } = sizeOf(phone);
  const room = width - 2 * padX - NAME_GAP - figureWidth(row.value, size) - (row.kind === "book" ? indent + inset : 0);
  if (room < Math.max(LEAST_NAME, longestWord(row.name, size) * narrow)) return Infinity;
  const words = textWidth(row.name, size) * narrow;
  // Words do not fill their lines to the end.
  const lines = words <= room ? 1 : Math.max(2, Math.ceil((words * 1.1) / room));
  return Math.max(least, Math.ceil(lines * size * LINE_HEIGHT + 2 * padY) + 1);
}

/**
 * The lines in lists beside each other, as even as they can be. A list begins
 * only with a group or with a line that is in none, so no book is without its
 * heading. There are fewer lists than asked for when there is nothing to cut.
 */
export function splitRows(rows: TableRow[], count: number, heightOf: (row: TableRow) => number): TableRow[][] {
  const parts: { rows: TableRow[]; height: number }[] = [];
  rows.forEach((row) => {
    if (row.kind !== "book" || !parts.length) parts.push({ rows: [], height: 0 });
    const last = parts[parts.length - 1];
    last.rows.push(row);
    last.height += heightOf(row);
  });
  if (count < 2 || parts.length < 2) return [rows];
  const fill = (most: number) => {
    const lists: TableRow[][] = [];
    let used = Infinity;
    parts.forEach((part) => {
      if (used + part.height > most) {
        lists.push([]);
        used = 0;
      }
      lists[lists.length - 1].push(...part.rows);
      used += part.height;
    });
    return lists;
  };
  let low = Math.max(...parts.map((part) => part.height));
  if (low === Infinity) return [rows];
  let high = parts.reduce((sum, part) => sum + part.height, 0);
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (fill(middle).length <= count) high = middle;
    else low = middle + 1;
  }
  return fill(high);
}

type Lists = { sides: [left: TableRow[][], right: TableRow[][]]; height: number };

/** How a table stands at a width: the lists of each side, and how high the longest of them is. */
function layout({ sides, net }: Table, width: number, phone: boolean): Lists {
  const statement = net === undefined;
  const { least, row } = sizeOf(phone);
  // The sides of a statement are both there, also where one is empty.
  const both = statement || (sides[0].length > 0 && sides[1].length > 0);
  const from = both ? 2 : 1;
  const most = Math.max(from, Math.floor(width / (statement && !phone ? LEAST_LIST : least)));
  let best: Lists | undefined;
  for (let count = from; count <= most; count++) {
    const wide = width / count;
    const heights = sides.map((rows) => {
      const inset = insetOf(rows, wide, phone);
      const known = new Map(rows.map((one) => [one, rowHeight(one, wide, inset, phone)]));
      return (one: TableRow) => known.get(one)!;
    });
    let lowest: Lists | undefined;
    for (let left = both ? 1 : sides[0].length ? count : 0; left <= (both ? count - 1 : count); left++) {
      const asked = [left, count - left];
      const lists = sides.map((rows, side) => (asked[side] ? splitRows(rows, asked[side], heights[side]) : [])) as Lists["sides"];
      if (count > from && lists.some((own, side) => own.length < asked[side])) continue;
      const height = Math.max(0, ...lists.flatMap((own, side) => own.map((rows) => rows.reduce((sum, one) => sum + heights[side](one), 0))));
      if (!lowest || height < lowest.height) lowest = { sides: lists, height };
      if (!both) break;
    }
    // Two lists are how a statement is known: more of them only where they save a good deal.
    if (lowest && (!best || (both ? lowest.height <= Math.min(best.height - 3 * row, best.height * 0.8) : lowest.height < best.height))) best = lowest;
  }
  return best!;
}

/** The lists of the left side and of the right side, all of one width. */
export const tableLists = (table: Table, width: number, phone: boolean) => layout(table, width, phone).sides;

/** How high a table is at any width. */
export function tableHeight(table: Table, phone: boolean): HeightAt {
  const { size, narrow, padX, alone, side, head, title, foot } = sizeOf(phone);
  const { net } = table;
  const both = net === undefined || (table.sides[0].length > 0 && table.sides[1].length > 0);
  const around = 2 + (both ? head : 0) + (table.totals ? foot : 0) + (net === undefined ? 0 : title + foot);
  const last = net === undefined ? 0 : 2 * padX + NAME_GAP + textWidth(NET, size * FOOT_SIZE) * narrow + figureWidth(net, size * FOOT_SIZE, "Dr");
  const least = Math.max(both ? 2 * side : alone, last);
  const known = new Map<number, number>();
  return (width) => {
    let height = known.get(width);
    if (height === undefined) known.set(width, (height = width < least ? Infinity : around + layout(table, width, phone).height));
    return height;
  };
}

/** Of a statement with all that belongs to it: narrower than this it has no other beside it. */
const LEAST_PAGE = 480;

/**
 * Two statements beside each other like the pages of an open book, when that is
 * not higher than one under the other: how wide the first is, or null. The one
 * that is longer gets more of the width if it then ends earlier.
 */
export function openBook(first: HeightAt, second: HeightAt, width: number, gap: number): number | null {
  const room = width - gap;
  if (room < 2 * LEAST_PAGE) return null;
  let best = { own: 0, height: Infinity };
  // From the middle to both sides, so that of two that are as good the more even one is taken.
  for (let off = 0; off <= 14; off += 1) {
    for (const percent of off ? [50 - off, 50 + off] : [50]) {
      const own = Math.round((room * percent) / 100);
      if (Math.min(own, room - own) < LEAST_PAGE) continue;
      const height = Math.max(first(own), second(room - own));
      if (height < best.height - 20) best = { own, height };
    }
  }
  return best.height <= (first(width) + second(width)) * 1.1 ? best.own : null;
}

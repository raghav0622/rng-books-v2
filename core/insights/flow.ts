import { fireDate } from "@/schema-utils";
import { type GroupKind, bookKind, isMoney } from "./classify";
import type { InsightBook } from "./monthly";

type Line = {
  date: Date;
  type: "CR" | "DR";
  amount: number;
  transacionCategory?: string;
  primaryBook?: string;
  secondaryBook?: string | null;
};
type Book = { id: string; name: string; group: string; transactions?: unknown[] };
type GroupLike = { id: string; name: string; group?: string };

/** Whose money it is: that of all accounts together, of cash and bank, or of one account by its id. */
export type Scope = "all" | "cash" | (string & {});
/** From one month to another, both as "2026-04" and both within. */
export type Span = { from: string; to: string };

/** Paise, by month and by the book on the other side. */
export type Moves = { opening: number; months: Map<string, Map<string, { in: number; out: number }>> };

const monthOf = (date: Date) => {
  const day = fireDate(date);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}`;
};
const NO_BOOK = "";

/**
 * All that moved. What went from one account to another is left out where both
 * are looked at, because the money never left; for a single account it counts.
 */
export function movesOf(accounts: Book[], groups: GroupLike[], scope: Scope): Moves {
  const inside = new Set(accounts.filter((book) => scope === "all" || (scope === "cash" ? isMoney(bookKind(book, groups)) : book.id === scope)).map((book) => book.id));
  const moves: Moves = { opening: 0, months: new Map() };
  accounts.forEach((book) => {
    if (!inside.has(book.id)) return;
    ((book.transactions ?? []) as Line[]).forEach((line) => {
      const kind = line.transacionCategory ?? "simple";
      const paise = Math.round(line.amount * 100);
      // In an account book CR is money in.
      if (kind === "open") moves.opening += line.type === "CR" ? paise : -paise;
      if (kind !== "simple") return;
      const other = (line.primaryBook === book.id ? line.secondaryBook : line.primaryBook) || NO_BOOK;
      if (inside.has(other)) return;
      const key = monthOf(line.date);
      let month = moves.months.get(key);
      if (!month) moves.months.set(key, (month = new Map()));
      let row = month.get(other);
      if (!row) month.set(other, (row = { in: 0, out: 0 }));
      row[line.type === "CR" ? "in" : "out"] += paise;
    });
  });
  return moves;
}

export type MonthRow = { key: string; label: string; in: number; out: number; net: number };

export const monthRows = (moves: Moves, months: { key: string; label: string }[]): MonthRow[] =>
  months.map(({ key, label }) => {
    const sum = { in: 0, out: 0 };
    moves.months.get(key)?.forEach((row) => {
      sum.in += row.in;
      sum.out += row.out;
    });
    return { key, label, in: sum.in / 100, out: sum.out / 100, net: (sum.in - sum.out) / 100 };
  });

export type FlowBook = { id: string; name: string; recordType: "account-book" | "ledger-book"; amount: number };
export type FlowGroup = { id: string; name: string; amount: number; books: FlowBook[] };
export type FlowSide = { total: number; groups: FlowGroup[] };
export type Flow = { opening: number; in: FlowSide; out: FlowSide; net: number; closing: number; /** What the net is made of. */ parts: { name: string; net: number }[] };

const DAILY = "Day to day";
const PARTS = [DAILY, "Assets and investments", "Loans and drawings", "Own cash and bank"];
const partOf = (kind: GroupKind) =>
  isMoney(kind) ? PARTS[3] : ["fixed", "investments", "deposits", "loans-given"].includes(kind) ? PARTS[1] : ["loans-taken", "drawings"].includes(kind) ? PARTS[2] : DAILY;

const largestFirst = <T extends { name: string; amount: number }>(rows: T[]) => rows.sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

/** Where the money came from and went, in the year or in some months of it. */
export function flowOf(moves: Moves, { accounts, ledgers, groups }: { accounts: Book[]; ledgers: Book[]; groups: GroupLike[] }, span?: Span | null): Flow {
  let opening = moves.opening;
  const books = new Map<string, { in: number; out: number }>();
  moves.months.forEach((month, key) =>
    month.forEach((row, id) => {
      if (span && key < span.from) opening += row.in - row.out;
      if (span && (key < span.from || key > span.to)) return;
      const sum = books.get(id) ?? { in: 0, out: 0 };
      books.set(id, { in: sum.in + row.in, out: sum.out + row.out });
    })
  );

  const known = new Map<string, Omit<FlowBook, "amount"> & { group: string }>();
  accounts.forEach(({ id, name, group }) => known.set(id, { id, name, group, recordType: "account-book" }));
  ledgers.forEach(({ id, name, group }) => known.set(id, { id, name, group, recordType: "ledger-book" }));
  const groupName = new Map(groups.map((group) => [group.id, group.name]));

  const parts = new Map(PARTS.map((name) => [name, 0]));
  const side = (way: "in" | "out"): FlowSide => {
    const found = new Map<string, FlowGroup>();
    let total = 0;
    books.forEach((row, id) => {
      if (!row[way]) return;
      total += row[way];
      const book = known.get(id);
      const groupId = book && groupName.has(book.group) ? book.group : "";
      const group = found.get(groupId) ?? { id: groupId, name: groupName.get(groupId) ?? "Not in a group", amount: 0, books: [] };
      group.amount += row[way];
      group.books.push({ id: book?.id ?? "", name: book?.name ?? "No second book", recordType: book?.recordType ?? "ledger-book", amount: row[way] / 100 });
      found.set(groupId, group);
      const part = book ? partOf(bookKind(book, groups)) : DAILY;
      parts.set(part, parts.get(part)! + (way === "in" ? row[way] : -row[way]));
    });
    return { total: total / 100, groups: largestFirst(Array.from(found.values(), (group) => ({ ...group, amount: group.amount / 100, books: largestFirst(group.books) }))) };
  };
  const [came, went] = [side("in"), side("out")];
  const net = Math.round((came.total - went.total) * 100);
  return {
    opening: opening / 100,
    in: came,
    out: went,
    net: net / 100,
    closing: (opening + net) / 100,
    parts: Array.from(parts, ([name, paise]) => ({ name, net: paise / 100 })).filter((part) => part.net),
  };
}

const NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (key: string) => NAMES[Number(key.slice(5)) - 1];

/** What it is called on the page. */
export function spanName(span: Span | null, months: { key: string }[]) {
  if (!span) return "Whole year";
  if (span.from === span.to) return `${monthName(span.from)} ${span.from.slice(0, 4)}`;
  const quarter = Math.floor(months.findIndex((month) => month.key === span.from) / 3) + 1;
  return `Q${quarter}, ${monthName(span.from).slice(0, 3)} to ${monthName(span.to).slice(0, 3)} ${span.to.slice(0, 4)}`;
}

const back = (key: string, years: number) => `${Number(key.slice(0, 4)) - years}${key.slice(4)}`;

/** The books with the entries of these months alone, or of the same months some years earlier. */
export function inMonths(books: InsightBook[], span: Span | null, yearsBack = 0): InsightBook[] {
  if (!span) return books;
  const [from, to] = [back(span.from, yearsBack), back(span.to, yearsBack)];
  return books.map((book) => ({
    ...book,
    transactions: book.transactions.filter((line) => {
      const key = monthOf(line.date);
      return key >= from && key <= to;
    }),
  }));
}

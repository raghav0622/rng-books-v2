import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";

type Line = {
  date: Date;
  type: "CR" | "DR";
  amount: number;
  transacionCategory: string;
  primaryBook: string;
  secondaryBook?: string | null;
};

export type InsightBook = {
  id: string;
  name: string;
  group: string;
  transactions: Line[];
};

export type MonthRow = { key: string; label: string; in: number; out: number; net: number };

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Money that came in and went out each month. With `onlyId` it is that one
 * account, transfers included; without it, moves between your own accounts
 * are left out because the money never left you.
 */
export function monthlyFlow(
  accounts: InsightBook[],
  months: { key: string; label: string }[],
  onlyId?: string
): MonthRow[] {
  const own = new Set(accounts.map((account) => account.id));
  const rows = new Map(months.map((m) => [m.key, { ...m, in: 0, out: 0, net: 0 }]));
  accounts.forEach((account) => {
    if (onlyId && account.id !== onlyId) return;
    account.transactions.forEach((line) => {
      if (line.transacionCategory !== "simple") return;
      const other = line.primaryBook === account.id ? line.secondaryBook : line.primaryBook;
      if (!onlyId && other && own.has(other)) return;
      const row = rows.get(dayjs(fireDate(line.date)).format("YYYY-MM"));
      if (!row) return;
      if (line.type === "CR") row.in += line.amount;
      else row.out += line.amount;
    });
  });
  return Array.from(rows.values()).map((row) => ({
    ...row,
    in: round(row.in),
    out: round(row.out),
    net: round(row.in - row.out),
  }));
}

/** What a ledger gained (+) or spent (−) from entries up to `until`, without its opening balance. */
export function movement(book: InsightBook, until?: Date): number {
  const end = until ? dayjs(until).endOf("day") : null;
  return round(
    book.transactions.reduce((sum, line) => {
      if (line.transacionCategory !== "simple") return sum;
      if (end && dayjs(fireDate(line.date)).isAfter(end)) return sum;
      return sum + (line.type === "CR" ? line.amount : -line.amount);
    }, 0)
  );
}

export type ComparisonRow = {
  id: string;
  name: string;
  group: string;
  now: number;
  before: number;
  change: number;
};

/**
 * Each ledger this year against last year, biggest change first. Books keep
 * their id when a year is carried forward; a book made again by hand is found
 * by its name.
 */
export function compareYears(
  current: InsightBook[],
  previous: InsightBook[],
  options: { now?: Date; before?: Date } = {}
): ComparisonRow[] {
  const left = new Map(previous.map((book) => [book.id, book]));
  const take = (book: InsightBook) => {
    const found =
      left.get(book.id) ??
      Array.from(left.values()).find(
        (old) =>
          old.name.trim().toLowerCase() === book.name.trim().toLowerCase() &&
          !current.some((other) => other.id === old.id)
      );
    if (found) left.delete(found.id);
    return found;
  };
  const rows = current.map((book) => {
    const old = take(book);
    const now = movement(book, options.now);
    const before = old ? movement(old, options.before) : 0;
    return { id: book.id, name: book.name, group: book.group, now, before, change: round(now - before) };
  });
  left.forEach((old) => {
    const before = movement(old, options.before);
    rows.push({ id: old.id, name: old.name, group: old.group, now: 0, before, change: round(-before) });
  });
  return rows
    .filter((row) => row.now !== 0 || row.before !== 0)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || a.name.localeCompare(b.name));
}

/** While a year is running, compare it with the same days of last year. */
export function comparisonDates(fyStart: Date, fyEnd: Date, today = new Date()) {
  const now = dayjs(today);
  if (now.isBefore(dayjs(fyStart)) || now.isAfter(dayjs(fyEnd).endOf("day"))) {
    return null;
  }
  return { now: now.toDate(), before: now.subtract(1, "year").toDate() };
}

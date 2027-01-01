import { withEmptyLines } from "../utils/emptyLines";
import { fireDate, isWithinDays } from "@/schema-utils";
import dayjs from "dayjs";
import { v4 as uuidv4 } from "uuid";
import type { BookType, NewSimpleVoucerPayload } from "./_schema";
import { duplicateKey } from "./duplicates";
import { evaluateAmount } from "./keyboardEntry";

/*
 * Many entries typed in one go, a line for each. Mostly the next one is of the
 * same day and the same book as the one before it: an empty line shows what
 * stands above it, and keeps that as soon as something is typed in it.
 */

type Side = "CR" | "DR";
/** What a line takes over from the one above it. */
export type Above = { date: Date; bookId: string | null; type: Side };

/** An entry as it is typed. What is missing of `Above` is as in the line above. */
export type ManyLine = Partial<Above> & {
  key: string;
  /** Typed for a date, but it is none. */
  wrongDate?: string;
  linkedId: string | null;
  amountText: string;
  particular: string;
};
export type FullLine = ManyLine & Above;
export type LineBox = "date" | "book" | "linked" | "amount";
type NamedBook = { id: string; name: string; recordType: string; locked?: boolean };
type FindBook = (id?: string | null) => NamedBook | null;

export const newLine = (): ManyLine => ({ key: uuidv4(), linkedId: null, amountText: "", particular: "" });

/** Something was typed that is worth saving; a date alone is not. */
export const isUsed = ({ linkedId, amountText, particular }: ManyLine) => !!linkedId || [amountText, particular].some((text) => !!text.trim());

/** Every line with what it takes over; the first one from `start`. */
export function fillDown(lines: ManyLine[], start: Above): FullLine[] {
  let above = start;
  return lines.map((line) => {
    const full = { ...line, date: line.date ?? above.date, bookId: line.bookId === undefined ? above.bookId : line.bookId, type: line.type ?? above.type };
    above = full;
    return full;
  });
}

/** At least so many lines, and always empty ones at the end. */
export const withRoom = (lines: ManyLine[], least: number): ManyLine[] => withEmptyLines(lines, least, isUsed, newLine);

export function changeLine(lines: ManyLine[], key: string, next: Partial<ManyLine>, start: Above, least: number): ManyLine[] {
  const at = lines.findIndex((line) => line.key === key);
  if (at < 0) return lines;
  const changed: ManyLine = { ...lines[at], ...(next.date ? { wrongDate: undefined } : null), ...next };
  const now = lines.map((line, i) => (i === at ? changed : line));
  // From now on it stands by itself: what is changed above does not reach it any more.
  if (isUsed(changed)) now[at] = fillDown(now.slice(0, at + 1), start)[at];
  return withRoom(now, least);
}

export const removeLine = (lines: ManyLine[], key: string, least: number) => withRoom(lines.filter((line) => line.key !== key), least);

/** What is missing or wrong in each box of a line; nothing in one that is not used. */
export function problemsOf(line: FullLine, year: { name: string; fyStart: Date; fyEnd: Date }, findBook: FindBook): Partial<Record<LineBox, string>> {
  if (!isUsed(line)) return {};
  const book = findBook(line.bookId);
  const linked = findBook(line.linkedId);
  const amount = evaluateAmount(line.amountText);
  const all: Record<LineBox, string | false | null> = {
    date: line.wrongDate !== undefined ? "Not a date" : !isWithinDays(line.date, year.fyStart, year.fyEnd) && `Outside FY ${year.name}`,
    book: !book ? "Pick the book" : !!book.locked && `${book.name} is locked`,
    linked: !linked ? "Pick the linked book" : linked.id === book?.id ? "Pick a different book" : !!linked.locked && `${linked.name} is locked`,
    amount: !line.amountText.trim() ? "Type the amount" : amount === null ? "Not an amount" : amount <= 0 && "More than zero",
  };
  return Object.fromEntries(Object.entries(all).filter(([, text]) => text)) as Partial<Record<LineBox, string>>;
}

const paise = (amount: number) => Math.round(amount * 100);
/** What a line does to its own book, in paise; null as long as that is not known. */
function change({ amountText, type }: FullLine) {
  const amount = evaluateAmount(amountText);
  return amount === null || amount <= 0 ? null : type === "CR" ? paise(amount) : -paise(amount);
}

/** How many lines are used, and what they add to their books and take from them. */
export function sumUp(lines: FullLine[]): { count: number; CR: number; DR: number } {
  const sums = { CR: 0, DR: 0 };
  lines.forEach((line) => (sums[line.type] += Math.abs(change(line) ?? 0)));
  return { count: lines.filter(isUsed).length, CR: sums.CR / 100, DR: sums.DR / 100 };
}

type Row = { date: Date; prevBalance: number; nextBalance: number };
const dayOf = (date: Date) => dayjs(fireDate(date)).startOf("day").valueOf();

/**
 * What the one book of these lines stands at after each of them, once they are
 * saved: an entry goes behind those of its day that are there, and before all
 * later ones. `rows` are the entries it has, oldest first.
 */
export function balancesAfter(rows: Row[], lines: FullLine[]): Map<string, number> {
  const days = rows.map((row) => dayOf(row.date));
  const known = lines.flatMap((line) => {
    const by = line.wrongDate === undefined ? change(line) : null;
    return by === null ? [] : [{ key: line.key, day: dayOf(line.date), by }];
  });
  return new Map(
    known.map(({ key, day }, i) => {
      let last = days.length - 1;
      while (last >= 0 && days[last] > day) last -= 1;
      const before = last >= 0 ? rows[last].nextBalance : rows[0]?.prevBalance ?? 0;
      const added = known.reduce((sum, other, at) => sum + (other.day < day || (other.day === day && at <= i) ? other.by : 0), 0);
      return [key, (paise(before) + added) / 100];
    })
  );
}

export type TypedEntry = { key: string; entry: NewSimpleVoucerPayload };

/** The entry of every line that is complete, in the order of the lines. */
export function entriesOf(lines: FullLine[], findBook: FindBook): TypedEntry[] {
  return lines.flatMap((line) => {
    const [book, linked, amount] = [findBook(line.bookId), findBook(line.linkedId), evaluateAmount(line.amountText)];
    if (!book || !linked || !amount) return [];
    return [
      {
        key: line.key,
        entry: {
          // Today comes with the time: later entries of the day would go before it.
          date: dayjs(line.date).startOf("day").toDate(),
          type: line.type,
          amount,
          particular: line.particular.trim() || undefined,
          primaryBook: book.id,
          primaryBookType: book.recordType as BookType,
          secondaryBook: linked.id,
          secondaryBookType: linked.recordType as BookType,
        },
      },
    ];
  });
}

/** The same day, amount, books and side: said of a line that is in the books already. */
export const IN_BOOKS = "books";

/** The lines that are in the books already, or that repeat a line above them, whose key they get. */
export function repeatsIn(entries: TypedEntry[], rowsOf: (bookId: string) => Parameters<typeof duplicateKey>[0][]): Map<string, string> {
  const saved = new Map<string, Set<string | null>>();
  const typed = new Map<string, string>();
  const found = new Map<string, string>();
  entries.forEach(({ key, entry }) => {
    const same = duplicateKey(entry)!;
    const own = saved.get(entry.primaryBook) ?? new Set(rowsOf(entry.primaryBook).map(duplicateKey));
    saved.set(entry.primaryBook, own);
    const earlier = own.has(same) ? IN_BOOKS : typed.get(same);
    if (earlier) found.set(key, earlier);
    else typed.set(same, key);
  });
  return found;
}

/** Which lines were told of and as what: once a line is another entry it is told of again. Empty without repeats. */
export const warningOf = (entries: TypedEntry[], repeats: Map<string, string>) =>
  entries.flatMap(({ key, entry }) => (repeats.has(key) ? [`${key}:${duplicateKey(entry)}`] : [])).join();

/** The lines as text, to have them again when the page was loaded anew; null when there is nothing in them. */
export function packLines(lines: ManyLine[]): string | null {
  const used = lines.map(isUsed).lastIndexOf(true);
  return used < 0 ? null : JSON.stringify(lines.slice(0, used + 1));
}

export function unpackLines(text: string | null): ManyLine[] | null {
  try {
    const lines: unknown = JSON.parse(text ?? "");
    if (!Array.isArray(lines) || !lines.length) return null;
    return (lines as (ManyLine & { date?: string })[]).map((line) => ({ ...line, ...(line.date ? { date: new Date(line.date) } : null) }) as ManyLine);
  } catch {
    return null;
  }
}

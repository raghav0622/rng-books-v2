import { fireDate } from "@/schema-utils";
import { byName } from "../utils/sortOrder";
import { BookKind, DR_CR, drCr, kindOfRecord, fromTo } from "../utils/drcr";
import type { Book, BookEntry } from "../voucher/_schema";
import type { HeadEntry, Line } from "./statementLines";

const paise = (value: number) => Math.round(value * 100) / 100;

export const CLOSING = "Closing balance";

export type SummaryInput = {
  /** "" when every entry is already seen from its primary book. */
  bookId: string;
  kind: BookKind;
  /** The period's entries, opening balance entry left out. */
  entries: BookEntry[];
  opening: number;
  closing: number;
  names: Map<string, string>;
  /** Also gives the entries behind each amount (`Line.entries`), and which book each line is (`Line.book`). */
  withEntries?: boolean;
  /** For the cards on a page: the names without From and To, and which book each is. */
  asCards?: boolean;
};

/**
 * An entry with both its books, as its head can have entries of several: always
 * from the one credited to the one debited, "From Fees to IOB" on the Dr side
 * and "From IOB to Shadi" on the Cr side.
 */
export const entryWords = ({ side, book, other }: Pick<HeadEntry, "side" | "book" | "other">) =>
  side === "Cr" ? `From ${book} to ${other}` : `From ${other} to ${book}`;

/**
 * Entries as a T-account: Dr on the left, Cr on the right, one line per other
 * book with its net amount, the opening balance first and the closing balance
 * on the short side so both totals agree.
 */
export function summarySides({ bookId, kind, entries, opening, closing, names, withEntries, asCards }: SummaryInput) {
  // Dr adds, Cr takes away: a book with entries both ways shows once, with its net.
  const nets = new Map<string, { name: string; net: number; entries: HeadEntry[]; book?: string }>();
  entries.forEach((t) => {
    const side = drCr(t.type === "CR" ? 1 : -1, kind);
    const otherId = !bookId || t.primaryBook === bookId ? t.secondaryBook : t.primaryBook;
    const known = otherId ? names.get(otherId) : undefined;
    const name = known || (t.primaryBookType === "capital" ? "Capital A/c" : t.particular || "Other");
    // By id, so two books with the same name are not set off against each other.
    const key = known ? "id:" + otherId : "name:" + name;
    const line = nets.get(key) ?? { name, net: 0, entries: [], book: known && (asCards || withEntries) ? otherId! : undefined };
    const value = side === "Dr" ? t.amount : -t.amount;
    line.net += value;
    if (withEntries) {
      line.entries.push({ date: fireDate(t.date), side, book: names.get(bookId || t.primaryBook) ?? "", other: name, amount: value, narration: t.particular ?? "" });
    }
    nets.set(key, line);
  });
  const lines = (side: "Dr" | "Cr"): Line[] =>
    Array.from(nets.values())
      .map(({ name, net, entries, book }): Line => ({
        name,
        balance: paise(side === "Dr" ? net : -net),
        ...(withEntries ? { entries: entries.map((entry) => ({ ...entry, amount: side === "Dr" ? entry.amount : -entry.amount })) } : {}),
        ...(book ? { book } : {}),
      }))
      .filter((line) => line.balance > 0)
      .sort(byName);
  nets.forEach((line) => line.entries.sort((a, b) => a.date.getTime() - b.date.getTime()));

  const words = (side: "Dr" | "Cr", name: string) => (asCards ? name : `${fromTo(side)} ${name}`);
  const sides: Record<"Dr" | "Cr", Line[]> = { Dr: [], Cr: [] };
  const put = (side: "Dr" | "Cr", line: Line) => sides[side].push(line);
  if (opening) put(drCr(opening, kind), { name: "Opening balance", balance: Math.abs(opening), bold: true });
  DR_CR.forEach((side) => lines(side).forEach((line) => put(side, { ...line, name: words(side, line.name) })));
  // A Dr balance closes on the Cr side, and the other way round.
  if (closing) put(drCr(closing, kind) === "Dr" ? "Cr" : "Dr", { name: CLOSING, balance: Math.abs(closing), bold: true });
  const [left, right] = DR_CR.map((side) => sides[side]);
  const leftTotal = left.reduce((sum, l) => sum + l.balance, 0);
  const rightTotal = right.reduce((sum, l) => sum + l.balance, 0);
  return { left, right, leftTotal, rightTotal };
}

/** Opening balance and the entries after it, as the PDF prints the book. */
function bookParts(book: Book) {
  const entries = (book.transactions ?? []) as BookEntry[];
  const lead = entries.findIndex((t) => t.transacionCategory !== "open");
  const openRows = lead < 0 ? entries : entries.slice(0, lead);
  const first = entries[0];
  const opening = openRows.length
    ? openRows[openRows.length - 1].nextBalance
    : first
      ? first.prevBalance ?? 0
      : book.balance;
  return { opening, entries: lead < 0 ? [] : entries.slice(lead) };
}

/** A whole book's year (as the PDF prints it) as a T-account. */
export function bookSummarySides(book: Book, names: Map<string, string>) {
  return summarySides({
    bookId: book.id,
    kind: kindOfRecord(book.recordType),
    ...bookParts(book),
    closing: book.balance,
    names,
  });
}

/**
 * Several books of one kind read as a single book. An entry between two of
 * them (cash put in the bank) moves nothing in or out of the whole, so it is
 * left out of the T-account and given as `transfers`.
 */
export function combinedSummary(books: Book[], kind: BookKind, names: Map<string, string>, withEntries = false) {
  const ids = new Set(books.map((book) => book.id));
  const outside: BookEntry[] = [];
  let transfers = 0;
  const rows = books.map((book) => {
    const { opening, entries } = bookParts(book);
    let dr = 0;
    let cr = 0;
    entries.forEach((t) => {
      const side = drCr(t.type === "CR" ? 1 : -1, kind);
      if (side === "Dr") dr += t.amount;
      else cr += t.amount;
      const otherId = t.primaryBook === book.id ? t.secondaryBook : t.primaryBook;
      if (otherId && otherId !== book.id && ids.has(otherId)) {
        // Both books hold this entry: count it once.
        if (side === "Dr") transfers += t.amount;
      } else {
        // Seen from its own book, so the other side is always the secondary one.
        outside.push({ ...t, primaryBook: book.id, secondaryBook: otherId } as BookEntry);
      }
    });
    return { id: book.id, name: book.name, opening: paise(opening), dr: paise(dr), cr: paise(cr), closing: paise(book.balance) };
  });
  const sum = (key: "opening" | "dr" | "cr" | "closing") => paise(rows.reduce((total, row) => total + row[key], 0));
  const total = { opening: sum("opening"), dr: sum("dr"), cr: sum("cr"), closing: sum("closing") };
  const sides = summarySides({ bookId: "", kind, entries: outside, opening: total.opening, closing: total.closing, names, withEntries });
  return { ...sides, rows, total, transfers: paise(transfers) };
}

/** Books of one kind that a combined summary adds up; one book has nothing to combine. */
export const combinedParts = (accounts: Book[], ledgers: Book[]) =>
  [
    { id: "combined-accounts", title: "Accounts combined", kind: "account" as const, books: accounts },
    { id: "combined-ledgers", title: "Ledgers combined", kind: "ledger" as const, books: ledgers },
  ].filter((part) => part.books.length > 1);

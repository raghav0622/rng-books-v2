import { byName } from "../utils/sortOrder";
import { BookKind, drCr, kindOfRecord, toBy } from "../utils/drcr";
import type { Book, BookEntry } from "../voucher/_schema";
import type { Line } from "./statementLines";

export type SummaryInput = {
  bookId: string;
  kind: BookKind;
  /** The period's entries, opening balance entry left out. */
  entries: BookEntry[];
  opening: number;
  closing: number;
  names: Map<string, string>;
};

/**
 * Entries as a T-account: Dr on the left, Cr on the right, one line per other
 * book (amounts added up), the opening balance first and the closing balance
 * on the short side so both totals agree.
 */
export function summarySides({ bookId, kind, entries, opening, closing, names }: SummaryInput) {
  const sums = { Dr: new Map<string, number>(), Cr: new Map<string, number>() };
  entries.forEach((t) => {
    const side = drCr(t.type === "CR" ? 1 : -1, kind);
    const otherId = t.primaryBook === bookId ? t.secondaryBook : t.primaryBook;
    const name =
      (otherId && names.get(otherId)) ||
      (t.primaryBookType === "capital" ? "Capital A/c" : t.particular || "Other");
    sums[side].set(name, (sums[side].get(name) ?? 0) + t.amount);
  });
  const lines = (side: "Dr" | "Cr"): Line[] =>
    Array.from(sums[side], ([name, balance]) => ({ name, balance })).sort(byName);

  const left: Line[] = [];
  const right: Line[] = [];
  if (opening) {
    const dr = drCr(opening, kind) === "Dr";
    (dr ? left : right).push({ name: `${toBy(dr ? "Dr" : "Cr")} Opening balance`, balance: Math.abs(opening), bold: true });
  }
  left.push(...lines("Dr").map((l) => ({ ...l, name: `${toBy("Dr")} ${l.name}` })));
  right.push(...lines("Cr").map((l) => ({ ...l, name: `${toBy("Cr")} ${l.name}` })));
  if (closing) {
    // A Dr balance closes on the Cr side, and the other way round.
    const dr = drCr(closing, kind) === "Dr";
    (dr ? right : left).push({ name: `${toBy(dr ? "Cr" : "Dr")} Closing balance`, balance: Math.abs(closing), bold: true });
  }
  const leftTotal = left.reduce((sum, l) => sum + l.balance, 0);
  const rightTotal = right.reduce((sum, l) => sum + l.balance, 0);
  return { left, right, leftTotal, rightTotal };
}

/** A whole book's year (as the PDF prints it) as a T-account. */
export function bookSummarySides(book: Book, names: Map<string, string>) {
  const entries = (book.transactions ?? []) as BookEntry[];
  const lead = entries.findIndex((t) => t.transacionCategory !== "open");
  const openRows = lead < 0 ? entries : entries.slice(0, lead);
  const first = entries[0];
  const opening = openRows.length
    ? openRows[openRows.length - 1].nextBalance
    : first
      ? first.prevBalance ?? 0
      : book.balance;
  return summarySides({
    bookId: book.id,
    kind: kindOfRecord(book.recordType),
    entries: lead < 0 ? [] : entries.slice(lead),
    opening,
    closing: book.balance,
    names,
  });
}

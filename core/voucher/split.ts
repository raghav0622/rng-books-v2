import { currency, fireDate } from "@/schema-utils";
import type { YearDraft } from "../year/draft";
import type { Bill, BookType, SimpleVoucher } from "./_schema";
import { evaluateAmount } from "./keyboardEntry";

/*
 * One payment that goes to several books, such as an EMI: principal to the loan,
 * the rest to interest. It is kept as one entry for each book, all on one day and
 * with the same `split`, so every balance and report counts it as it always did.
 */

type Side = "CR" | "DR";
const flip = (type: Side): Side => (type === "CR" ? "DR" : "CR");
const paise = (amount: number) => Math.round(amount * 100);

/** A line of the form: `less` is taken off the payment, such as TDS held back. */
export type SplitLine = { amountText: string; less: boolean };

/**
 * What each line is worth. The last line without an amount takes what is left,
 * a line for what is taken off only if there is too much in the others.
 * Without a whole amount it is the sum of the lines. `left` is what no line has.
 */
export function shareOut(whole: number | null, lines: SplitLine[]): { total: number | null; amounts: (number | null)[]; left: number } {
  const typed = lines.map((line) => {
    if (!line.amountText.trim()) return null;
    const amount = evaluateAmount(line.amountText);
    return amount === null ? null : paise(line.less ? -Math.abs(amount) : amount);
  });
  const sum = typed.reduce<number>((all, amount) => all + (amount ?? 0), 0);
  const total = whole !== null ? paise(whole) : typed.every((amount) => amount !== null) ? sum : null;
  const rest = total === null ? 0 : total - sum;
  const empty = lines.flatMap((line, i) => (line.amountText.trim() ? [] : [i]));
  const own = empty.filter((i) => lines[i].less === rest < 0);
  const open = own.length ? own[own.length - 1] : rest < 0 ? empty[empty.length - 1] : undefined;
  const amounts = typed.map((amount, i) => (i === open && rest ? rest : amount));
  const shared = amounts.reduce<number>((all, amount) => all + (amount ?? 0), 0);
  return {
    total: total === null ? null : total / 100,
    amounts: amounts.map((amount) => (amount === null ? null : amount / 100)),
    left: total === null ? 0 : (total - shared) / 100,
  };
}

export type SplitPart = {
  /** Missing for a line that is new. */
  id?: string;
  book: string;
  bookType: BookType;
  /** Below zero: on the other side, taken off the payment. */
  amount: number;
  particular?: string;
};

export type SplitPayment = {
  split: string;
  date: Date;
  type: Side;
  /** The book the whole payment is in. */
  book: string;
  bookType: BookType;
  reference?: string;
  parts: SplitPart[];
};

type Row = {
  id: string;
  type: Side;
  amount: number;
  date: Date;
  split?: string | null;
  particular?: string | null;
  reference?: string | null;
  primaryBook: string;
  primaryBookType?: string | null;
  secondaryBook?: string;
  secondaryBookType?: string | null;
};

const dayOf = (row: Pick<Row, "date">) => fireDate(row.date).toDateString();
/** Entries of one payment have one key and one day; one moved to another day stands alone. */
const keyOf = (row: Pick<Row, "date" | "split">) => (row.split ? `${row.split}|${dayOf(row)}` : null);
const signed = (row: Pick<Row, "type" | "amount">) => (row.type === "CR" ? paise(row.amount) : -paise(row.amount));

/** All parts of the payment `entry` belongs to, from the entries of one book. */
export function partsWith<T extends Row>(entry: Pick<Row, "date" | "split">, rows: T[]): T[] {
  const key = keyOf(entry);
  return key ? rows.filter((row) => keyOf(row) === key) : [];
}

/** The same from any of its entries: the book they share has them all. */
export function wholeOf<T extends Row>(entry: Pick<Row, "date" | "split" | "primaryBook" | "secondaryBook">, rowsOf: (bookId: string) => T[]): T[] {
  const [first, second] = [entry.primaryBook, entry.secondaryBook].map((id) => (id ? partsWith(entry, rowsOf(id)) : []));
  return second.length > first.length ? second : first;
}

/** The payment as it was typed. `rows` are its parts as the shared book shows them. */
export function readSplit(rows: Row[]): (Omit<SplitPayment, "split" | "date" | "reference"> & { total: number }) | null {
  const [first] = rows;
  if (!first) return null;
  const inAll = (id?: string) => !!id && rows.every((row) => row.primaryBook === id || row.secondaryBook === id);
  const book = inAll(first.primaryBook) ? first.primaryBook : inAll(first.secondaryBook) ? first.secondaryBook! : first.primaryBook;
  const sideOf = (row: Row, id: string) => (row.primaryBook === id ? row.primaryBookType : row.secondaryBookType) as BookType;
  const sum = rows.reduce((all, row) => all + signed(row), 0);
  const type: Side = sum >= 0 ? "CR" : "DR";
  return {
    book,
    bookType: sideOf(first, book),
    type,
    total: Math.abs(sum) / 100,
    parts: rows.map((row) => {
      const other = row.primaryBook === book ? row.secondaryBook! : row.primaryBook;
      return {
        id: row.id,
        book: other,
        bookType: sideOf(row, other),
        amount: (signed(row) * (type === "CR" ? 1 : -1)) / 100,
        particular: row.particular ?? undefined,
      };
    }),
  };
}

/** Writes a payment's entries: `before` are those it has now, `sent` its new files. */
export function writeSplit(draft: YearDraft, before: SimpleVoucher[], payment: SplitPayment, sent?: { id: string; bills: Bill[] }) {
  const stays = new Set(payment.parts.map((part) => part.id));
  const gone = before.filter((entry) => !stays.has(entry.id));
  gone.forEach((entry) => draft.takeVoucher(entry));
  const split = payment.parts.length > 1 ? payment.split : undefined;
  const ids = payment.parts.map((part, i) => {
    const fields = {
      date: payment.date,
      amount: Math.abs(part.amount),
      type: part.amount < 0 ? flip(payment.type) : payment.type,
      particular: part.particular,
      reference: payment.reference,
      primaryBook: payment.book,
      primaryBookType: payment.bookType,
      secondaryBook: part.book,
      secondaryBookType: part.bookType,
      split,
    };
    const old = before.find((entry) => entry.id === part.id);
    if (!old) return draft.createSimpleVoucher(fields, i === 0 ? sent?.id : undefined, i === 0 ? sent?.bills : undefined).id;
    const same =
      paise(old.amount) === paise(fields.amount) &&
      old.type === fields.type &&
      dayOf(old) === dayOf(fields) &&
      (old.particular || undefined) === fields.particular &&
      (old.reference || undefined) === fields.reference &&
      (old.split || undefined) === split &&
      [old.primaryBook, old.secondaryBook].sort().join() === [payment.book, part.book].sort().join();
    // An edit is written down in the entry's history: only where something changed.
    if (!same) draft.updateSimpleVoucher(old, fields);
    return old.id;
  });
  draft.keepTogether(payment.book, ids);
  // A photo on a line that went stays with the payment.
  const bills = gone.flatMap((entry) => entry.bills ?? []);
  if (bills.length) draft.setVoucherBills(ids[0], [...(draft.getVoucher(ids[0])?.bills ?? []), ...bills]);
}

export type Joined<T> = T & { parts?: T[] };

/** The entries of one book with each split payment as the one line the bank shows. */
export function joinSplits<T extends Row>(rows: T[]): Joined<T>[] {
  const groups = new Map<string, T[]>();
  rows.forEach((row) => {
    const key = keyOf(row);
    if (key) groups.set(key, [...(groups.get(key) ?? []), row]);
  });
  return rows.flatMap((row): Joined<T>[] => {
    const parts = groups.get(keyOf(row) ?? "");
    const sum = parts?.reduce((all, part) => all + signed(part), 0) ?? 0;
    if (!parts || parts.length < 2 || !sum) return [row];
    if (parts[0] !== row) return [];
    const reference = parts.find((part) => part.reference)?.reference;
    return [{ ...row, amount: Math.abs(sum) / 100, type: sum > 0 ? "CR" : "DR", reference, parts }];
  });
}

/** What to say on each entry that is part of a larger payment. */
export function splitNotes(rows: Row[]): Map<string, string> {
  const notes = new Map<string, string>();
  joinSplits(rows).forEach((row) => row.parts?.forEach((part) => notes.set(part.id, `part of ${currency(row.amount).trim()}`)));
  rows.forEach((row) => row.split && !notes.has(row.id) && notes.set(row.id, "part of a payment"));
  return notes;
}

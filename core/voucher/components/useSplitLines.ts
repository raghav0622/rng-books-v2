"use client";

import { currency } from "@/schema-utils";
import { useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { evaluateAmount } from "../keyboardEntry";
import { shareOut } from "../split";
import type { EntryBook } from "./useEntryForm";

/** One book of a payment that goes to several; `less` is taken off it, such as TDS. */
export type SplitRow = { key: string; id?: string; bookId: string | null; amountText: string; less: boolean; particular?: string };

const newRow = (row?: Partial<SplitRow>): SplitRow => ({ key: uuidv4(), bookId: null, amountText: "", less: false, ...row });
const isBlank = (row: SplitRow) => !row.bookId && !row.amountText.trim();
/** "9.5%" is a yearly rate. */
const rateIn = (text: string) => {
  const found = /^\s*(\d+(?:\.\d+)?)\s*%\s*$/.exec(text);
  return found ? Number(found[1]) : null;
};

/** A part as it is kept, the way it is typed. */
export const typedPart = ({ amount, rate, book, ...part }: { id?: string; book: string; amount?: number | null; rate?: number | null; particular?: string }): Partial<SplitRow> => ({
  ...part,
  bookId: book,
  amountText: rate ? `${rate}%` : amount ? String(Math.abs(amount)) : "",
  less: (amount ?? 0) < 0,
});

/**
 * The lines of a payment that goes to several books, as they are typed. `lines`
 * is null while there is only one linked book.
 */
export function useSplitLines({
  start,
  amountText,
  bookId,
  findBook,
  rates,
}: {
  start: Partial<SplitRow>[] | null;
  /** What was typed for the whole payment. */
  amountText: string;
  /** The book the whole payment is in. */
  bookId?: string | null;
  findBook: (id?: string | null) => EntryBook | null;
  /** A line can be a yearly rate, "9.5%": interest on the loan that gets the rest. */
  rates?: boolean;
}) {
  const [rows, setRows] = useState<SplitRow[] | null>(() => start?.map(newRow) ?? null);
  const [first, setFirst] = useState(rows);

  const rateOf = (row: SplitRow) => (rates ? rateIn(row.amountText) : null);
  const hasRate = !!rows?.some((row) => rateOf(row) !== null);
  // Interest is known only when it is due, and so is what the other lines get.
  const share = rows && !hasRate ? shareOut(evaluateAmount(amountText), rows) : null;
  const lines =
    rows?.map((row, i) => ({
      ...row,
      book: findBook(row.bookId),
      amount: share ? share.amounts[i] : evaluateAmount(row.amountText),
      rate: rateOf(row),
    })) ?? null;
  // A line with nothing in it is not meant yet, as long as nothing is left for it.
  const used = lines?.filter((line) => !isBlank(line) || line.amount) ?? [];
  const open = used.filter((line) => !line.amountText.trim());
  const left = share?.left ? `${currency(Math.abs(share.left)).trim()} ${share.left > 0 ? "left" : "too much"}` : null;

  const lineProblem = (line: (typeof used)[number]) =>
    !line.book
      ? "Pick a book for every line"
      : line.book.id === bookId
        ? `${line.book.name} is the book itself. Pick another`
        : line.book.locked
          ? `${line.book.name} is locked`
          : line.rate !== null
            ? line.rate > 0 && line.rate <= 60 ? null : "The rate is % a year, such as 9.5%"
            : !line.amount && (line.amountText.trim() || !hasRate)
              ? `Type the amount for ${line.book.name}`
              : null;
  const problem = !used.length
    ? "Pick the books"
    : (used.map(lineProblem).find(Boolean) ??
      (hasRate && open.length !== 1 ? "Leave only the loan without an amount: it gets the rest" : left));

  return {
    lines,
    /** Those that count. */
    used,
    /** The whole payment: what was typed for it, or else the lines added up. */
    total: share && !amountText.trim() ? share.total : evaluateAmount(amountText),
    /** "₹350.00 left" or "₹350.00 too much": what the lines and the amount differ by. */
    left,
    problem,
    changed: rows !== first,
    split: (line: Partial<SplitRow>) => setRows([newRow(line), newRow()]),
    /** Ready lines, as a calculator gives them; the first is for the book that was linked. */
    fill: (parts: Parameters<typeof typedPart>[0][], line: Partial<SplitRow>) =>
      setRows(parts.map((part, i) => newRow(i ? typedPart(part) : { ...line, ...typedPart(part), bookId: part.book || line.bookId || null }))),
    setLine: (key: string, next: Partial<Pick<SplitRow, "bookId" | "amountText">>) =>
      setRows((prev) => prev && prev.map((row) => (row.key === key ? { ...row, ...next } : row))),
    /** `less`: for something taken off the payment. A line nobody has used yet becomes it. */
    addLine: (less = false) =>
      setRows((prev) => {
        const last = prev?.[prev.length - 1];
        if (!prev || !last) return prev;
        return less && !last.less && isBlank(last) ? [...prev.slice(0, -1), { ...last, less }] : [...prev, newRow({ less })];
      }),
    /** Gives the line that is left when it was the last but one: then there is one linked book again. */
    takeOut: (key: string): SplitRow | null => {
      const rest = rows?.filter((row) => row.key !== key) ?? [];
      setRows(rest.length > 1 ? rest : null);
      return rest.length === 1 ? rest[0] : null;
    },
    /** One linked book again, for the next entry. */
    reset: () => {
      setRows(null);
      setFirst(null);
    },
  };
}

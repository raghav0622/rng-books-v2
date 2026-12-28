import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import type { BookEntry, BookType } from "../voucher/_schema";
import { writeSplit } from "../voucher/split";
import type { YearDraft } from "../year/draft";
import { RecurringEntry, dueDate, partsFor, recurringVoucherId } from "./schedule";

/** Every book a repeating entry is written in. */
export const booksOfRecurring = (item: RecurringEntry) =>
  Array.from(new Set([item.primaryBook, item.secondaryBook, ...(item.parts ?? []).map((part) => part.book)]));

/** Puts a repeating entry into the books for one month. The entry has a fixed id, so a month is never added twice. */
export function postRecurring(draft: YearDraft, item: RecurringEntry, month: string) {
  const date = dueDate(month, item.day);
  const id = recurringVoucherId(item.id, month);
  const typeOf = (bookId: string): BookType => (draft.accountView(bookId) ? "account-book" : "ledger-book");
  const base = { date, type: item.type, particular: item.particular ?? undefined, reference: undefined, split: undefined };

  // What is still owed the evening before: a loan taken stands below zero, a loan given above it.
  const owed = (bookId: string) => {
    const rows = ((draft.accountView(bookId) ?? draft.ledgerView(bookId))?.transactions ?? []) as BookEntry[];
    const before = rows.filter((row) => dayjs(fireDate(row.date)).isBefore(date, "day"));
    const balance = before[before.length - 1]?.nextBalance ?? 0;
    return item.type === "DR" ? -balance : balance;
  };
  const parts = item.parts?.length ? partsFor(item, owed) : [];
  if (parts.length > 1) {
    writeSplit(draft, [], {
      split: id, date, type: item.type, book: item.primaryBook, bookType: typeOf(item.primaryBook),
      parts: parts.map((part) => ({ ...part, bookType: typeOf(part.book), particular: base.particular })),
    }, { id, bills: [] });
    return;
  }
  const other = parts[0]?.book ?? item.secondaryBook;
  draft.createSimpleVoucher({ ...base, amount: item.amount, primaryBook: item.primaryBook, primaryBookType: typeOf(item.primaryBook), secondaryBook: other, secondaryBookType: typeOf(other) }, id);
}

import { number, numberPositive, optionalString, string } from "@/schema-utils";
import dayjs from "dayjs";
import z from "zod";

export const RecurringEntrySchema = z.object({
  id: string,
  /** The book the entry is posted from; CR / DR is read on this book. */
  primaryBook: string,
  secondaryBook: string,
  type: z.enum(["CR", "DR"]),
  amount: numberPositive,
  particular: optionalString,
  /** Day of the month; 31 means the last day in shorter months. */
  day: number,
  /** Months from one to the next. Left out: every month. */
  every: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]).nullish(),
  /** One of the months it comes in, 1 to 12; the others follow from `every`. */
  month: number.nullish(),
  /** One payment in several books, such as an EMI. `secondaryBook` is the first of them. */
  parts: z
    .array(
      z.object({
        book: string,
        /** Below zero: taken off. Neither this nor a rate: what the others leave. */
        amount: number.nullish(),
        /** Interest on the loan that gets the rest, % a year. */
        rate: number.nullish(),
      })
    )
    .nullish(),
});

export type RecurringEntry = z.infer<typeof RecurringEntrySchema>;
export type RepeatEvery = 1 | 3 | 6 | 12;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
type When = Pick<RecurringEntry, "every" | "month">;
const comesIn = ({ every, month }: When, number: number) => (number - (month ?? 1) + 12) % (every ?? 1) === 0;

/** Whether the entry comes in this month ("2026-04"). */
export const isDueIn = (item: When, monthKey: string) => comesIn(item, Number(monthKey.slice(5)));

/** The months it comes in, in short: "Jan, Apr, Jul, Oct". */
export const repeatMonths = (item: When) => MONTHS.filter((_, i) => comesIn(item, i + 1)).join(", ");

export function repeatText(item: When): string {
  const every = item.every ?? 1;
  if (every === 1) return "Every month";
  return every === 12 ? `Every year in ${repeatMonths(item)}` : `Every ${every} months: ${repeatMonths(item)}`;
}

/** The next day it comes on, `from` itself included. */
export function nextDue(item: When & Pick<RecurringEntry, "day">, from: Date): Date {
  for (let month = dayjs(from).startOf("month"); ; month = month.add(1, "month")) {
    const key = month.format("YYYY-MM");
    const day = dueDate(key, item.day);
    if (isDueIn(item, key) && !dayjs(day).isBefore(from, "day")) return day;
  }
}

/**
 * The same entry with the bank as its own book, when it was made in the other
 * one: an EMI opened in the loan is paid from the bank, and only so can it be
 * divided between the loan and its interest.
 */
export function seenFromBank<E extends Pick<RecurringEntry, "primaryBook" | "secondaryBook" | "type">>(entry: E, isBank: (bookId: string) => boolean): E {
  if (!isBank(entry.secondaryBook) || isBank(entry.primaryBook)) return entry;
  return { ...entry, primaryBook: entry.secondaryBook, secondaryBook: entry.primaryBook, type: entry.type === "CR" ? "DR" : "CR" };
}

/** What each book gets of one payment. `owed`: how much of a loan is still to be paid. */
export function partsFor(item: Pick<RecurringEntry, "amount" | "every" | "parts">, owed: (bookId: string) => number): { book: string; amount: number }[] {
  const parts = item.parts ?? [];
  const loan = parts.find((part) => !part.amount && !part.rate);
  const known = parts.map(({ amount, rate }) =>
    // To the rupee, as banks do.
    rate ? Math.round((Math.max(0, loan ? owed(loan.book) : 0) * rate * (item.every ?? 1)) / 1200) : (amount ?? 0)
  );
  const rest = Math.round((item.amount - known.reduce((sum, amount) => sum + amount, 0)) * 100) / 100;
  return parts.map((part, i) => ({ book: part.book, amount: part === loan ? rest : known[i] })).filter((part) => part.amount);
}

export type MonthOption = { key: string; label: string };

/** Every month of the financial year, in order. */
export function monthsOfYear(fyStart: Date, fyEnd: Date): MonthOption[] {
  const months: MonthOption[] = [];
  const last = dayjs(fyEnd).startOf("month");
  for (let m = dayjs(fyStart).startOf("month"); !m.isAfter(last); m = m.add(1, "month")) {
    months.push({ key: m.format("YYYY-MM"), label: m.format("MMM YYYY") });
  }
  return months;
}

/** This month when it falls in the year, otherwise the nearest month of the year. */
export function defaultMonth(months: MonthOption[], today = new Date()): string {
  const key = dayjs(today).format("YYYY-MM");
  if (!months.length || months.some((m) => m.key === key)) {
    return key;
  }
  return key < months[0].key ? months[0].key : months[months.length - 1].key;
}

export function dueDate(monthKey: string, day: number): Date {
  const first = dayjs(`${monthKey}-01`);
  return first.date(Math.min(Math.max(1, Math.round(day)), first.daysInMonth())).toDate();
}

/** One fixed id per template and month: the same month can never be posted twice. */
export function recurringVoucherId(templateId: string, monthKey: string) {
  return `rec-${templateId}-${monthKey}`;
}

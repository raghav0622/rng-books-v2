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
});

export type RecurringEntry = z.infer<typeof RecurringEntrySchema>;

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

import { fireDate } from "@/schema-utils";
import type { BookEntry } from "../voucher/_schema";
import type { FyPeriod } from "./periodFilter";

export type BookMonth = {
  key: string;
  label: string;
  /** Entries that take the book up (CR as it is stored), and down. */
  in: number;
  out: number;
  /** What the book stood at when the month ended; null after its last entry. */
  closing: number | null;
};

const monthOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
const paise = (value: number) => Math.round(value * 100);

/** A book month by month, from its entries in their order. The opening balance is no entry of a month. */
export function bookMonths(entries: BookEntry[], months: { key: string; label: string }[]): BookMonth[] {
  const sums = new Map<string, { in: number; out: number; closing: number }>();
  let last = "";
  entries.forEach((entry) => {
    const key = monthOf(fireDate(entry.date));
    const sum = sums.get(key) ?? { in: 0, out: 0, closing: 0 };
    sum.closing = paise(entry.nextBalance);
    if (entry.transacionCategory !== "open") {
      sum[entry.type === "CR" ? "in" : "out"] += paise(entry.amount);
      if (key > last) last = key;
    }
    sums.set(key, sum);
  });
  let closing: number | null = null;
  return months.map(({ key, label }) => {
    const sum = sums.get(key);
    if (sum) closing = sum.closing / 100;
    return { key, label, in: (sum?.in ?? 0) / 100, out: (sum?.out ?? 0) / 100, closing: key <= last ? closing : null };
  });
}

type QuarterId = Extract<FyPeriod, { kind: "quarter" }>["id"];

/** April to June is the first quarter, whenever the year itself began. */
export function quartersOf<Month extends { key: string }>(months: Month[]): { id: QuarterId; months: Month[] }[] {
  const quarters: { id: QuarterId; months: Month[] }[] = [];
  months.forEach((month) => {
    const id = `q${Math.floor(((Number(month.key.slice(5)) + 8) % 12) / 3) + 1}` as QuarterId;
    const known = quarters.find((quarter) => quarter.id === id);
    if (known) known.months.push(month);
    else quarters.push({ id, months: [month] });
  });
  return quarters;
}

const NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const monthName = (key: string) => NAMES[Number(key.slice(5)) - 1];
const QUARTERS: Record<QuarterId, string> = { q1: "Apr to Jun", q2: "Jul to Sep", q3: "Oct to Dec", q4: "Jan to Mar" };

/** What the chosen time is called; nothing for the whole year. */
export const periodWords = (period: FyPeriod) => (period.kind === "month" ? monthName(period.id) : period.kind === "quarter" ? QUARTERS[period.id] : "");

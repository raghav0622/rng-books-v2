import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import type { BankLine } from "./parseStatement";

export type BookLine = {
  id: string;
  date: Date;
  type: "CR" | "DR";
  amount: number;
  particular?: string | null;
  reference?: string | null;
  transacionCategory?: string;
};

/** Cheque or UPI number as letters and digits only; short ones match too much. */
export const refKey = (text?: string | null) => {
  const key = (text ?? "").replace(/[^0-9a-z]/gi, "").toUpperCase();
  return key.length >= 4 ? key : null;
};

export type Pair<T> = { line: BankLine; entry: T };

export type MatchResult<T> = {
  matched: Pair<T>[];
  /** Same side and nearly the same day, but the amount looks mistyped. */
  amountDiffers: Pair<T>[];
  /** On the bank statement, not in the books. */
  missing: BankLine[];
  /** In the books for the statement's dates, not on the statement. */
  extra: T[];
};

const paise = (amount: number) => Math.round(amount * 100);
const digits = (amount: number) =>
  String(paise(amount)).replace(/0+$/, "").split("").sort().join("");

/** Swapped digits, a missing or extra zero, or within 2% (bank charges, rounding). */
export function looksMistyped(a: number, b: number): boolean {
  const [x, y] = [paise(a), paise(b)];
  if (x === y) return false;
  return digits(a) === digits(b) || Math.abs(x - y) <= Math.max(x, y) * 0.02;
}

/** A date as a day number: a year of lines against a year of entries is far too many date objects. */
const dayOf = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

/** Pair each line with one entry, closest dates first, so repeats of an amount do not cross. */
function pairUp<T extends BookLine>(
  lines: BankLine[],
  entries: T[],
  days: number,
  fits: (line: BankLine, entry: T) => boolean
): Pair<T>[] {
  const options: { line: BankLine; entry: T; gap: number }[] = [];
  const dated = entries.map((entry) => ({ entry, day: dayOf(fireDate(entry.date)) }));
  lines.forEach((line) => {
    const on = dayOf(line.date);
    dated.forEach(({ entry, day }) => {
      const gap = Math.abs(on - day);
      if (gap <= days && line.type === entry.type && fits(line, entry)) options.push({ line, entry, gap });
    });
  });
  options.sort((a, b) => a.gap - b.gap);
  const usedLines = new Set<string>();
  const usedEntries = new Set<string>();
  const pairs: Pair<T>[] = [];
  options.forEach(({ line, entry }) => {
    if (usedLines.has(line.id) || usedEntries.has(entry.id)) return;
    usedLines.add(line.id);
    usedEntries.add(entry.id);
    pairs.push({ line, entry });
  });
  return pairs.sort((a, b) => a.line.date.getTime() - b.line.date.getTime());
}

/**
 * Compare a bank statement with the entries of that account. `days` is how
 * late the bank may show an entry (cheques, weekends).
 */
export function matchStatement<T extends BookLine>(
  lines: BankLine[],
  entries: T[],
  days = 3
): MatchResult<T> {
  if (!lines.length) {
    return { matched: [], amountDiffers: [], missing: [], extra: [] };
  }
  const times = lines.map((line) => line.date.getTime());
  const from = dayjs(Math.min(...times)).startOf("day");
  const to = dayjs(Math.max(...times)).endOf("day");
  // Opening and closing lines are not bank movements.
  const simple = entries.filter((entry) => (entry.transacionCategory ?? "simple") === "simple");

  // A cheque or UPI number on the bank line settles it, even weeks apart.
  const byRef = pairUp(lines, simple.filter((entry) => refKey(entry.reference)), 45, (line, entry) => {
    const key = refKey(entry.reference)!;
    return paise(line.amount) === paise(entry.amount) && line.description.replace(/[^0-9a-z]/gi, "").toUpperCase().includes(key);
  });
  const refLines = new Set(byRef.map((pair) => pair.line.id));
  const refEntries = new Set(byRef.map((pair) => pair.entry.id));

  const usable = simple.filter((entry) => {
    const date = dayjs(fireDate(entry.date));
    return (
      !refEntries.has(entry.id) &&
      !date.isBefore(from.subtract(days, "day")) &&
      !date.isAfter(to.add(days, "day"))
    );
  });

  const matched = [
    ...byRef,
    ...pairUp(
      lines.filter((line) => !refLines.has(line.id)),
      usable,
      days,
      (line, entry) => paise(line.amount) === paise(entry.amount)
    ),
  ];
  const doneLines = new Set(matched.map((pair) => pair.line.id));
  const doneEntries = new Set(matched.map((pair) => pair.entry.id));
  const restLines = lines.filter((line) => !doneLines.has(line.id));
  const restEntries = usable.filter((entry) => !doneEntries.has(entry.id));

  const amountDiffers = pairUp(restLines, restEntries, days, (line, entry) =>
    looksMistyped(line.amount, entry.amount)
  );
  amountDiffers.forEach((pair) => {
    doneLines.add(pair.line.id);
    doneEntries.add(pair.entry.id);
  });

  return {
    matched,
    amountDiffers,
    missing: restLines.filter((line) => !doneLines.has(line.id)),
    extra: restEntries.filter((entry) => {
      const date = dayjs(fireDate(entry.date));
      return !doneEntries.has(entry.id) && !date.isBefore(from) && !date.isAfter(to);
    }),
  };
}

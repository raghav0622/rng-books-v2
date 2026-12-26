import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import { BookEntry } from "../voucher/_schema";

export type FyPeriod =
  | { kind: "fy"; id: "fy" }
  | { kind: "quarter"; id: "q1" | "q2" | "q3" | "q4" }
  | { kind: "month"; id: string };

export type PeriodChip = {
  id: string;
  label: string;
  period: FyPeriod;
};

export function fyPeriodChips(fyName: string, fyStart: Date, fyEnd: Date): PeriodChip[] {
  const start = dayjs(fireDate(fyStart)).startOf("day");
  const end = dayjs(fireDate(fyEnd)).startOf("day");
  const chips: PeriodChip[] = [
    { id: "fy", label: fyName, period: { kind: "fy", id: "fy" } },
    { id: "q1", label: "Q1", period: { kind: "quarter", id: "q1" } },
    { id: "q2", label: "Q2", period: { kind: "quarter", id: "q2" } },
    { id: "q3", label: "Q3", period: { kind: "quarter", id: "q3" } },
    { id: "q4", label: "Q4", period: { kind: "quarter", id: "q4" } },
  ];

  let cursor = start;
  while (!cursor.isAfter(end, "month")) {
    chips.push({
      id: cursor.format("YYYY-MM"),
      label: cursor.format("MMM"),
      period: { kind: "month", id: cursor.format("YYYY-MM") },
    });
    cursor = cursor.add(1, "month");
  }
  return chips;
}

function quarterRange(
  fyStart: Date,
  quarter: "q1" | "q2" | "q3" | "q4"
): { start: dayjs.Dayjs; end: dayjs.Dayjs } {
  const startYear = dayjs(fireDate(fyStart)).year();
  switch (quarter) {
    case "q1":
      return {
        start: dayjs(new Date(startYear, 3, 1)),
        end: dayjs(new Date(startYear, 5, 30)),
      };
    case "q2":
      return {
        start: dayjs(new Date(startYear, 6, 1)),
        end: dayjs(new Date(startYear, 8, 30)),
      };
    case "q3":
      return {
        start: dayjs(new Date(startYear, 9, 1)),
        end: dayjs(new Date(startYear, 11, 31)),
      };
    case "q4":
      return {
        start: dayjs(new Date(startYear + 1, 0, 1)),
        end: dayjs(new Date(startYear + 1, 2, 31)),
      };
  }
}

export function periodBounds(
  period: FyPeriod,
  fyStart: Date,
  fyEnd: Date
): { start: dayjs.Dayjs; end: dayjs.Dayjs } {
  if (period.kind === "fy") {
    return {
      start: dayjs(fireDate(fyStart)).startOf("day"),
      end: dayjs(fireDate(fyEnd)).endOf("day"),
    };
  }
  if (period.kind === "quarter") {
    const range = quarterRange(fyStart, period.id);
    return { start: range.start.startOf("day"), end: range.end.endOf("day") };
  }
  const month = dayjs(period.id + "-01");
  return {
    start: month.startOf("month"),
    end: month.endOf("month"),
  };
}

export function entryInPeriod(
  entry: Pick<BookEntry, "date">,
  period: FyPeriod,
  fyStart: Date,
  fyEnd: Date
) {
  const { start, end } = periodBounds(period, fyStart, fyEnd);
  const date = dayjs(fireDate(entry.date));
  return !date.isBefore(start) && !date.isAfter(end);
}

export function filterBookEntries(
  transactions: BookEntry[],
  period: FyPeriod,
  fyStart: Date,
  fyEnd: Date
) {
  if (period.kind === "fy") {
    return transactions;
  }
  return transactions.filter((row) => entryInPeriod(row, period, fyStart, fyEnd));
}

const isOpening = (row: BookEntry) => row.transacionCategory === "open";

/** Debit and credit of the period. The opening balance entry is the Opening, not a debit or credit. */
export function periodDebitCredit(transactions: BookEntry[]) {
  const rows = transactions.filter((row) => !isOpening(row));
  const sum = (type: BookEntry["type"]) => rows.reduce((total, row) => (row.type === type ? total + row.amount : total), 0);
  const debits = rows.filter((row) => row.type === "DR").length;
  const debit = sum("DR");
  const credit = sum("CR");
  return { debit, credit, balance: credit - debit, debits, credits: rows.length - debits };
}

/**
 * Balance the period starts from: after every entry before it and after the
 * book's opening balance entry. The balance column keeps stored nextBalance.
 */
export function openingBeforePeriod(
  all: BookEntry[],
  period: FyPeriod,
  fyStart: Date,
  fyEnd: Date
) {
  if (all.length === 0) {
    return 0;
  }
  const { start } = periodBounds(period, fyStart, fyEnd);
  let opening = all[0].prevBalance ?? 0;
  for (const row of all) {
    if (isOpening(row) || dayjs(fireDate(row.date)).isBefore(start)) {
      opening = row.nextBalance;
    } else {
      break;
    }
  }
  return opening;
}

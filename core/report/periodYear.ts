import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import type { Company } from "../company/_schema";
import type { FY } from "../fy";
import type { BookEntry } from "../voucher/_schema";
import { decorateGroups } from "../year/watch";

type FullFY = FY & { company: Company };

/**
 * The year as a report for one period sees it: each book keeps only the
 * period's entries (its opening is the balance before the first of them), and
 * every balance is the balance on the period's last day. So statements read
 * "as on" that day and book statements show just the period.
 */
export function yearForPeriod(fy: FullFY, from: Date, to: Date): FullFY {
  const start = dayjs(from).startOf("day");
  const end = dayjs(to).endOf("day");
  const fyStart = dayjs(fireDate(fy.fyStart)).startOf("day");
  const fyEnd = dayjs(fireDate(fy.fyEnd)).endOf("day");
  if (!start.isAfter(fyStart) && !end.isBefore(fyEnd)) return fy;

  const day = (entry: { date: unknown }) => dayjs(fireDate(entry.date as Date));
  const cut = <T extends { transactions?: unknown[]; balance: number }>(book: T): T => {
    const all = (book.transactions ?? []) as BookEntry[];
    const upToEnd = all.filter((entry) => !day(entry).isAfter(end));
    const inPeriod = upToEnd.filter((entry) => !day(entry).isBefore(start));
    const balance = upToEnd.length
      ? upToEnd[upToEnd.length - 1].nextBalance
      : all.length
        ? all[0].prevBalance ?? 0
        : book.balance;
    return {
      ...book,
      transactions: inPeriod,
      balance,
      transactionCount: inPeriod.length,
      lastTransactionDate: inPeriod.length ? inPeriod[inPeriod.length - 1].date : undefined,
    };
  };

  const accounts = fy.accounts.map(cut);
  const ledgers = fy.ledgers.map(cut);
  const groups = decorateGroups(fy.groups, accounts, ledgers);
  const ledgerSum = ledgers.reduce((sum, ledger) => sum + (ledger.balance || 0), 0);

  return {
    ...fy,
    // The cover and headings print these dates.
    fyStart: start.toDate(),
    fyEnd: dayjs(to).startOf("day").toDate(),
    accounts,
    ledgers,
    groups,
    capitalCarryFoward: (fy.capitalBackForward || 0) + ledgerSum,
    transactions: fy.transactions.filter((voucher) => {
      const date = day(voucher);
      return !date.isBefore(start) && !date.isAfter(end);
    }),
  };
}

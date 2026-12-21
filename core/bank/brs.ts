import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import type { BookLine, MatchResult } from "./matchStatement";
import type { BankLine } from "./parseStatement";

export type BrsItem = { date: Date; text: string; amount: number };

export type Brs = {
  asOn: Date;
  /** As per books: + is money in the bank (Dr in the account). */
  bookBalance: number;
  /** Cheques issued and entered, not yet paid by the bank: add. */
  notPresented: BrsItem[];
  /** Deposits entered, not yet credited by the bank: less. */
  notCredited: BrsItem[];
  /** Credited by the bank, not in the books (interest, direct receipts): add. */
  bankCredits: BrsItem[];
  /** Debited by the bank, not in the books (charges, auto-debits): less. */
  bankDebits: BrsItem[];
  /** Same entry, different amount: bank minus books, signed. */
  differences: BrsItem[];
  /** Book balance with every item above applied. */
  workedOut: number;
  /** Closing balance printed on the statement, if it has a balance column. */
  bankBalance: number | null;
  /** Bank minus worked out; 0 when everything is explained. */
  unexplained: number | null;
};

const sum = (items: BrsItem[]) => items.reduce((total, item) => total + item.amount, 0);
const round = (value: number) => Math.round(value * 100) / 100;

/** The statement's closing balance: its latest line, whichever way the file is sorted. */
export function statementClosing(lines: BankLine[]): number | null {
  const withBalance = lines.filter((line) => line.balance !== undefined);
  if (!withBalance.length) return null;
  const first = withBalance[0];
  const last = withBalance[withBalance.length - 1];
  return (first.date.getTime() > last.date.getTime() ? first : last).balance ?? null;
}

type Entry = BookLine & { nextBalance?: number; particular?: string | null; secondaryName?: string };

/**
 * Bank reconciliation statement on the last date of the statement, from a
 * Match bank result. Starts from the books and explains each gap.
 */
export function buildBrs<T extends Entry>(
  lines: BankLine[],
  entries: T[],
  result: MatchResult<T>,
  describe: (entry: T) => string
): Brs | null {
  if (!lines.length) return null;
  const asOn = new Date(Math.max(...lines.map((line) => line.date.getTime())));
  const until = dayjs(asOn).endOf("day");
  const upTo = entries.filter((entry) => !dayjs(fireDate(entry.date)).isAfter(until));
  const bookBalance = upTo.length ? upTo[upTo.length - 1].nextBalance ?? 0 : 0;

  const fromEntry = (entry: T): BrsItem => ({ date: fireDate(entry.date), text: describe(entry), amount: entry.amount });
  const fromLine = (line: BankLine): BrsItem => ({ date: line.date, text: line.description || "Bank line", amount: line.amount });

  // Entries after the statement's last day are not gaps yet.
  const open = result.extra.filter((entry) => !dayjs(fireDate(entry.date)).isAfter(until));
  const notPresented = open.filter((entry) => entry.type === "DR").map(fromEntry);
  const notCredited = open.filter((entry) => entry.type === "CR").map(fromEntry);
  const bankCredits = result.missing.filter((line) => line.type === "CR").map(fromLine);
  const bankDebits = result.missing.filter((line) => line.type === "DR").map(fromLine);
  const differences = result.amountDiffers.map(({ line, entry }) => ({
    date: line.date,
    text: `${describe(entry)} · bank ${line.amount.toLocaleString("en-IN")}, books ${entry.amount.toLocaleString("en-IN")}`,
    amount: round((line.amount - entry.amount) * (line.type === "CR" ? 1 : -1)),
  }));

  const workedOut = round(
    bookBalance + sum(notPresented) - sum(notCredited) + sum(bankCredits) - sum(bankDebits) + sum(differences)
  );
  const bankBalance = statementClosing(lines);
  return {
    asOn,
    bookBalance: round(bookBalance),
    notPresented,
    notCredited,
    bankCredits,
    bankDebits,
    differences,
    workedOut,
    bankBalance,
    unexplained: bankBalance === null ? null : round(bankBalance - workedOut),
  };
}

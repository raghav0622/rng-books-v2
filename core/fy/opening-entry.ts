import { v4 as uuidv4 } from "uuid";
import { AccountBook } from "../account/_schema";
import { LedgerBook } from "../ledger/_schema";

export function openingEntryForBook(
  book: AccountBook | LedgerBook,
  date: Date
): {
  voucher: Record<string, unknown>;
  entry: Record<string, unknown> & { nextBalance: number };
} | null {
  const rows = book.transactions || [];
  const last = rows[rows.length - 1] as { nextBalance?: number } | undefined;
  const balance =
    last && typeof last.nextBalance === "number"
      ? last.nextBalance
      : book.balance || 0;
  if (!balance) {
    return null;
  }

  const type = balance > 0 ? "CR" : "DR";
  const amount = Math.abs(balance);
  const voucher = {
    id: uuidv4(),
    date,
    amount,
    particular: "Balance carried forward",
    type,
    primaryBook: book.id,
    primaryBookType: book.recordType,
    transacionCategory: "open",
  };
  return {
    voucher,
    entry: {
      ...voucher,
      serial: 1,
      prevBalance: 0,
      nextBalance: type === "CR" ? amount : -amount,
    },
  };
}
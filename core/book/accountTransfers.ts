import { fireDate } from "@/schema-utils";
import { byName } from "../utils/sortOrder";
import type { Book, BookEntry, Voucher } from "../voucher/_schema";

export type AccountTransfer<T = Voucher | BookEntry> = {
  id: string;
  date: Date;
  /** The account the money left (Cr). */
  from: string;
  /** The account the money came to (Dr). */
  to: string;
  amount: number;
  narration: string;
  entry: T;
};

/**
 * Entries with an account on both sides: cash put in the bank, bank to bank.
 * Takes the year's vouchers or the entries of some books; an entry held by
 * both of its books is given once.
 */
export function accountTransfers<T extends Voucher | BookEntry>(entries: T[]): AccountTransfer<T>[] {
  const out = new Map<string, AccountTransfer<T>>();
  entries.forEach((entry) => {
    if (entry.primaryBookType !== "account-book" || entry.secondaryBookType !== "account-book") return;
    if (!entry.primaryBook || !entry.secondaryBook || out.has(entry.id)) return;
    // CR adds to the primary account, so the money came to it.
    const came = entry.type === "CR";
    out.set(entry.id, {
      id: entry.id,
      date: entry.date,
      from: came ? entry.secondaryBook : entry.primaryBook,
      to: came ? entry.primaryBook : entry.secondaryBook,
      amount: entry.amount,
      narration: [entry.particular, entry.reference ? "Ref " + entry.reference : ""].filter(Boolean).join(" · "),
      entry,
    });
  });
  return Array.from(out.values());
}

export type TransferPair = { key: string; from: string; to: string; count: number; amount: number };

/** Total moved from each account to each other one, A to Z. */
export function transferPairs(transfers: AccountTransfer[], names: Map<string, string>): TransferPair[] {
  const pairs = new Map<string, TransferPair>();
  transfers.forEach(({ from, to, amount }) => {
    const key = from + ">" + to;
    const pair = pairs.get(key) ?? { key, from, to, count: 0, amount: 0 };
    pair.count += 1;
    pair.amount = Math.round((pair.amount + amount) * 100) / 100;
    pairs.set(key, pair);
  });
  const name = (id: string) => ({ name: names.get(id) ?? "" });
  return Array.from(pairs.values()).sort((a, b) => byName(name(a.from), name(b.from)) || byName(name(a.to), name(b.to)));
}

export type TransferAccount = { id: string; name: string; dr: number; cr: number; net: number };

/** What came to each account (Dr) and left it (Cr), A to Z. The nets always add up to zero. */
export function transferAccounts(transfers: AccountTransfer[], names: Map<string, string>): TransferAccount[] {
  const accounts = new Map<string, TransferAccount>();
  const paise = (value: number) => Math.round(value * 100) / 100;
  const add = (id: string, dr: number, cr: number) => {
    const row = accounts.get(id) ?? { id, name: names.get(id) ?? "", dr: 0, cr: 0, net: 0 };
    row.dr = paise(row.dr + dr);
    row.cr = paise(row.cr + cr);
    row.net = paise(row.dr - row.cr);
    accounts.set(id, row);
  };
  transfers.forEach(({ from, to, amount }) => {
    add(to, amount, 0);
    add(from, 0, amount);
  });
  return Array.from(accounts.values()).sort(byName);
}

/** Account to account entries of these accounts, oldest first. */
export const transfersOf = (accounts: Book[]) =>
  accountTransfers(accounts.flatMap((book) => (book.transactions ?? []) as BookEntry[])).sort(
    (a, b) => fireDate(a.date).getTime() - fireDate(b.date).getTime()
  );

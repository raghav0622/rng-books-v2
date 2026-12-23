import { fireDate } from "@/schema-utils";
import type { Voucher } from "../voucher/_schema";
import type { Backup } from "./format";

type Year = { id: string; name: string; accounts: { id: string; transactions?: unknown[] }[]; ledgers: { id: string; transactions?: unknown[] }[] };
type Row = { id: string; transacionCategory?: string };

/**
 * Entries of an old copy that no book of this year has now. One edited since is
 * left as it is; `noBook` counts those whose book was deleted meanwhile.
 */
export function entriesToBringBack(year: Year, old: Voucher[]): { entries: Voucher[]; noBook: number } {
  const books = new Map([...year.accounts, ...year.ledgers].map((book) => [book.id, (book.transactions ?? []) as Row[]]));
  const present = new Set(Array.from(books.values()).flatMap((rows) => rows.map((row) => row.id)));
  let noBook = 0;
  const entries: Voucher[] = [];
  old.forEach((voucher) => {
    if (voucher.primaryBookType === "capital" || present.has(voucher.id)) return;
    const ids = [voucher.primaryBook, voucher.secondaryBook].filter((id): id is string => !!id);
    if (ids.some((id) => !books.has(id))) {
      noBook += 1;
      return;
    }
    // A book has one opening balance; a second would double it.
    if (voucher.transacionCategory === "open" && books.get(voucher.primaryBook)!.some((row) => row.transacionCategory === "open")) return;
    // Its bill photos were deleted with it.
    const { bills: _bills, ...rest } = voucher;
    entries.push(rest as Voucher);
  });
  entries.sort((a, b) => fireDate(a.date).getTime() - fireDate(b.date).getTime());
  return { entries, noBook };
}

/** This year in a backup file: by its id, or by its name when restored as another company. */
export const yearInBackup = (backup: Backup, year: Pick<Year, "id" | "name">) =>
  backup.years.find((item) => item.id === year.id) ?? backup.years.find((item) => item.name === year.name);

import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import { drCr, kindOfRecord } from "../utils/drcr";

type Kind = "account-book" | "ledger-book" | "capital";
type Entry = { type: "CR" | "DR"; primaryBook?: string | null; primaryBookType?: string | null; secondaryBook?: string | null; secondaryBookType?: string | null };
export type EntrySide = { id: string; type: Kind };

/**
 * Which book is on the Dr side of an entry and which on its Cr side. CR and DR
 * are said of its first book: what an account gets is Dr, what a ledger gets
 * Cr. An opening balance has only one of the two.
 */
export function sidesOf(row: Entry): { debit?: EntrySide; credit?: EntrySide } {
  const side = (id?: string | null, type?: string | null) => (id && type ? { id, type: type as Kind } : undefined);
  const first = side(row.primaryBook, row.primaryBookType);
  const second = side(row.secondaryBook, row.secondaryBookType);
  return drCr(row.type === "CR" ? 1 : -1, kindOfRecord(row.primaryBookType ?? undefined)) === "Dr" ? { debit: first, credit: second } : { debit: second, credit: first };
}

/** Money that came in is 1, money that went out -1, and what only moved from one account or ledger to another 0. */
export function entryTone(row: Entry): 1 | 0 | -1 {
  if (row.secondaryBook && row.primaryBookType === row.secondaryBookType) return 0;
  return row.type === "CR" ? 1 : -1;
}

export const OPENING = "Opening balances";

/**
 * The entries as they are shown, in parts: month by month in the order of their
 * dates, the opening balances by themselves. Months that hold fewer than `least`
 * on an average are not taken apart.
 */
export function daySections<Row extends { date: unknown; transacionCategory?: string }>(rows: Row[], order: "asc" | "desc" | null, least = 0) {
  let parts: { title: string; rows: Row[] }[] = [];
  if (!order) return rows.length ? [{ title: "", rows }] : parts;
  const opening = rows.filter((row) => row.transacionCategory === "open");
  for (const row of rows) {
    if (row.transacionCategory === "open") continue;
    const title = dayjs(fireDate(row.date as Date)).format("MMMM YYYY");
    const last = parts[parts.length - 1];
    if (last?.title === title) last.rows.push(row);
    else parts.push({ title, rows: [row] });
  }
  const dated = rows.length - opening.length;
  if (parts.length > 1 && dated / parts.length < least) parts = [{ title: "", rows: parts.flatMap((part) => part.rows) }];
  if (opening.length) parts[order === "asc" ? "unshift" : "push"]({ title: OPENING, rows: opening });
  return parts;
}

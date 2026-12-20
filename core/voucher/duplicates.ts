import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";

type EntryLike = {
  date: Date;
  amount: number;
  type: "CR" | "DR";
  primaryBook: string;
  primaryBookType?: string | null;
  secondaryBook?: string | null;
  secondaryBookType?: string | null;
};

const flip = (type: "CR" | "DR") => (type === "CR" ? "DR" : "CR");

/**
 * Same day, amount, two books and direction give the same key, whichever book
 * the entry was posted from. Returns null for entries with only one book.
 */
export function duplicateKey(entry: EntryLike): string | null {
  if (!entry.secondaryBook) {
    return null;
  }
  let first = entry.primaryBook;
  let second = entry.secondaryBook;
  let type = entry.type;
  if (entry.primaryBookType === entry.secondaryBookType) {
    // Two books of one kind: the same entry reads CR in one and DR in the other.
    if (first > second) {
      [first, second] = [second, first];
      type = flip(type);
    }
  } else if (entry.primaryBookType === "ledger-book") {
    // Account and ledger: both read the same type.
    [first, second] = [second, first];
  }
  const day = dayjs(fireDate(entry.date)).format("YYYY-MM-DD");
  return [day, Math.round(entry.amount * 100), first, second, type].join("|");
}

export function findDuplicate<T extends EntryLike>(
  entry: EntryLike,
  existing: T[]
): T | undefined {
  const key = duplicateKey(entry);
  return key ? existing.find((row) => duplicateKey(row) === key) : undefined;
}

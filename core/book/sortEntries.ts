import { fireDate } from "@/schema-utils";
import type { BookEntry } from "../voucher/_schema";
import { SortState, sortRows } from "../utils/sortRows";

export type EntrySortKey = "serial" | "date" | "book" | "dr" | "cr" | "balance";

/** The order the entries are kept in; only here can one be moved up or down. */
export const SERIAL_ORDER: SortState<EntrySortKey> = { key: "serial", dir: "asc" };

export const isSerialOrder = (sort: SortState<EntrySortKey>) => sort.key === "serial" && sort.dir === "asc";

/** A book's entries by one column. An amount column puts the other side's entries last. */
export function sortEntries(
  rows: BookEntry[],
  sort: SortState<EntrySortKey>,
  { drType, otherBook }: { drType: "CR" | "DR"; otherBook: (row: BookEntry) => string | null | undefined }
): BookEntry[] {
  if (isSerialOrder(sort)) return rows;
  return sortRows(rows, sort, (row, key) => {
    switch (key) {
      case "serial":
        return row.serial;
      case "date":
        return fireDate(row.date).getTime();
      case "book":
        return otherBook(row) || row.particular;
      case "dr":
        return row.type === drType ? row.amount : null;
      case "cr":
        return row.type === drType ? null : row.amount;
      case "balance":
        return row.nextBalance;
    }
  });
}

import type { BookEntry } from "./_schema";

/** Every entry of a book except its opening balance. */
export function entriesExceptOpening(rows: BookEntry[]): BookEntry[] {
  return rows.filter((row) => row.transacionCategory !== "open");
}

/** Books whose entry lines a delete of these rows touches. */
export function booksOfEntries(rows: { primaryBook: string; secondaryBook?: string | null }[]): string[] {
  return Array.from(
    new Set(rows.flatMap((row) => [row.primaryBook, row.secondaryBook]).filter((id): id is string => !!id))
  );
}

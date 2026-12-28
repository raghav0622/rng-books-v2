import type { BookType } from "./_schema";

type Sides = {
  type: "CR" | "DR";
  /** Below zero for a part that is taken off. */
  amount: number;
  primaryBook: string;
  primaryBookType: BookType;
  secondaryBook?: string | null;
  secondaryBookType?: BookType | null;
};

/**
 * How much an entry changes the balance of this book. CR and DR are said of its
 * first book; one of the other kind goes the same way, one of the same kind the
 * other way.
 */
export function effectOn(bookId: string, { type, amount, primaryBook, primaryBookType, secondaryBook, secondaryBookType }: Sides) {
  const change = type === "CR" ? amount : -amount;
  if (bookId === primaryBook) return change;
  if (bookId !== secondaryBook) return 0;
  return primaryBookType === secondaryBookType ? -change : change;
}

import { BookKind, drCr } from "../utils/drcr";

type Row = {
  date: Date;
  type: "CR" | "DR";
  amount: number;
  particular?: string | null;
  reference?: string | null;
  primaryBook?: string;
  secondaryBook?: string | null;
  transacionCategory?: string;
};
export type LetterLine = { date: Date; text: string; dr: number; cr: number; balance: number };
/** Balances are signed like the book's own. */
export type Letter = { opening: number; dr: number; cr: number; closing: number; lines: LetterLine[] };

const round = (value: number) => Math.round(value * 100) / 100;

/** A party's account up to one day, for it to compare with its own books. */
export function letterOf(
  rows: Row[],
  { bookId, kind, asOn, nameOf }: { bookId: string; kind: BookKind; asOn: Date; nameOf: (id?: string | null) => string | undefined }
): Letter {
  const end = new Date(asOn.getFullYear(), asOn.getMonth(), asOn.getDate() + 1);
  const letter: Letter = { opening: 0, dr: 0, cr: 0, closing: 0, lines: [] };
  rows
    .filter((row) => row.date < end)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .forEach((row) => {
      const value = row.type === "CR" ? row.amount : -row.amount;
      letter.closing = round(letter.closing + value);
      if (row.transacionCategory === "open") {
        letter.opening = round(letter.opening + value);
        return;
      }
      const isDr = drCr(value, kind) === "Dr";
      letter[isDr ? "dr" : "cr"] = round(letter[isDr ? "dr" : "cr"] + row.amount);
      const note = row.particular?.trim() || nameOf(row.primaryBook === bookId ? row.secondaryBook : row.primaryBook) || "Entry";
      const text = row.reference && !note.includes(row.reference) ? `${note} (${row.reference})` : note;
      letter.lines.push({ date: row.date, text, dr: isDr ? row.amount : 0, cr: isDr ? 0 : row.amount, balance: letter.closing });
    });
  return letter;
}

/** Said to the party: our Dr is money it owes us. */
export const standing = (balance: number, kind: BookKind) =>
  !balance ? "nothing due on either side" : drCr(balance, kind) === "Dr" ? "receivable from you" : "payable to you";

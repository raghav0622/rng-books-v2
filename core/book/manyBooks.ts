import { v4 as uuidv4 } from "uuid";
import { evaluateAmount } from "../voucher/keyboardEntry";
import type { YearDraft } from "../year/draft";

/** Ledgers have no opening balance: a line of theirs is a group and a name. */
export type ManyKind = "account" | "ledger";

/** A book to be made. Without a group of its own it is in that of the line above. */
export type BookLine = { key: string; groupId?: string | null; name: string; amountText: string; /** CR adds to the book, DR takes away. */ type: "CR" | "DR" };
export type BookToMake = { key: string; groupId: string | null; name: string; /** Below zero: owed. */ opening: number };
export type BookBox = "group" | "name" | "amount";

export const newBookLine = (): BookLine => ({ key: uuidv4(), name: "", amountText: "", type: "CR" });
export const isLineUsed = ({ name, amountText }: BookLine) => !!name.trim() || !!amountText.trim();

/** The group of every line, by its key. */
export function groupsOfLines(lines: BookLine[], first: string | null): Map<string, string | null> {
  let above = first;
  return new Map(lines.map((line) => [line.key, (above = line.groupId === undefined ? above : line.groupId)]));
}

export function readBooks(lines: BookLine[], first: string | null): BookToMake[] {
  const groups = groupsOfLines(lines, first);
  return lines.filter(isLineUsed).map((line) => ({
    key: line.key,
    groupId: groups.get(line.key) ?? null,
    name: line.name.replace(/\s+/g, " ").trim(),
    opening: (evaluateAmount(line.amountText) ?? 0) * (line.type === "DR" ? -1 : 1) || 0,
  }));
}

/** What is missing or wrong, for each line that has something in it. */
export function bookProblems(lines: BookLine[], first: string | null, existing: string[]): Map<string, Partial<Record<BookBox, string>>> {
  const there = new Set(existing.map((name) => name.trim().toLowerCase()));
  const seen = new Set<string>();
  const texts = new Map(lines.map((line) => [line.key, line.amountText.trim()]));
  const found = new Map<string, Partial<Record<BookBox, string>>>();
  readBooks(lines, first).forEach(({ key, groupId, name }) => {
    const word = name.toLowerCase();
    const wrong: Partial<Record<BookBox, string>> = {};
    if (!groupId) wrong.group = "Pick the group";
    if (!name) wrong.name = "Type the name";
    else if (there.has(word)) wrong.name = "There already";
    else if (seen.has(word)) wrong.name = "Twice in the list";
    seen.add(word);
    const text = texts.get(key);
    if (text && evaluateAmount(text) === null) wrong.amount = "Not an amount";
    if (Object.keys(wrong).length) found.set(key, wrong);
  });
  return found;
}

/**
 * Rows copied from Excel: the name, then the opening balance if there is one.
 * "Dr" and "Cr" beside it are those of a balance, as the app shows them: Dr is
 * what one has, Cr what one owes.
 */
export function pasteBooks(kind: ManyKind, text: string): BookLine[] {
  const rows = text.split(/\r?\n/).map((row) => row.split("\t").map((cell) => cell.trim())).filter((cells) => cells.some(Boolean));
  const hasFigure = (cells: string[]) => cells.slice(1).some((cell) => /\d/.test(cell));
  // The names of the columns are no account.
  const body = rows.length > 1 && rows[0].slice(1).some(Boolean) && !hasFigure(rows[0]) && rows.slice(1).some(hasFigure) ? rows.slice(1) : rows;
  return body.map(([name, ...cells]) => {
    if (kind === "ledger") return { ...newBookLine(), name };
    const amount = cells.find((cell) => /\d/.test(cell)) ?? "";
    const owed = /\bcr\b/i.test(cells.join(" ").replace(/(\d)(cr|dr)/gi, "$1 $2"));
    const minus = /^[₹\s]*[-−(]/.test(amount);
    return { ...newBookLine(), name, amountText: (/\d[\d,]*(\.\d+)?|(?<![a-z])\.\d+/i.exec(amount)?.[0] ?? "").replace(/,/g, ""), type: owed !== minus ? "DR" : "CR" };
  });
}

/** Makes them all, accounts with their opening entries. */
export function makeBooks(draft: YearDraft, kind: ManyKind, books: BookToMake[], openDate: Date) {
  books.forEach(({ name, groupId, opening }) => {
    if (kind === "ledger") return void draft.createLedger({ name, group: groupId! });
    const book = draft.createAccount({ name, group: groupId!, openDate });
    if (!opening) return;
    draft.createSpecialVoucher({
      primaryBook: book.id,
      primaryBookType: "account-book",
      transacionCategory: "open",
      type: opening > 0 ? "CR" : "DR",
      amount: Math.abs(opening),
      date: openDate,
      particular: "Opening balance",
    });
  });
}

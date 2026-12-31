import { v4 as uuidv4 } from "uuid";
import { evaluateAmount } from "../voucher/keyboardEntry";
import type { YearDraft } from "../year/draft";

/** An account to be made. Without a group of its own it is in that of the line above. */
export type AccountLine = { key: string; groupId?: string | null; name: string; amountText: string; /** CR adds to the book, DR takes away. */ type: "CR" | "DR" };
export type AccountToMake = { key: string; groupId: string | null; name: string; /** Below zero: owed. */ opening: number };
export type AccountBox = "group" | "name" | "amount";

export const newAccountLine = (): AccountLine => ({ key: uuidv4(), name: "", amountText: "", type: "CR" });
export const isAccountUsed = ({ name, amountText }: AccountLine) => !!name.trim() || !!amountText.trim();

/** The group of every line, by its key. */
export function groupsOfLines(lines: AccountLine[], first: string | null): Map<string, string | null> {
  let above = first;
  return new Map(lines.map((line) => [line.key, (above = line.groupId === undefined ? above : line.groupId)]));
}

export function readAccounts(lines: AccountLine[], first: string | null): AccountToMake[] {
  const groups = groupsOfLines(lines, first);
  return lines.filter(isAccountUsed).map((line) => ({
    key: line.key,
    groupId: groups.get(line.key) ?? null,
    name: line.name.replace(/\s+/g, " ").trim(),
    opening: (evaluateAmount(line.amountText) ?? 0) * (line.type === "DR" ? -1 : 1) || 0,
  }));
}

/** What is missing or wrong, for each line that has something in it. */
export function accountProblems(lines: AccountLine[], first: string | null, existing: string[]): Map<string, Partial<Record<AccountBox, string>>> {
  const there = new Set(existing.map((name) => name.trim().toLowerCase()));
  const seen = new Set<string>();
  const texts = new Map(lines.map((line) => [line.key, line.amountText.trim()]));
  const found = new Map<string, Partial<Record<AccountBox, string>>>();
  readAccounts(lines, first).forEach(({ key, groupId, name }) => {
    const word = name.toLowerCase();
    const wrong: Partial<Record<AccountBox, string>> = {};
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
export function pasteAccounts(text: string): AccountLine[] {
  const rows = text.split(/\r?\n/).map((row) => row.split("\t").map((cell) => cell.trim())).filter((cells) => cells.some(Boolean));
  const hasFigure = (cells: string[]) => cells.slice(1).some((cell) => /\d/.test(cell));
  // The names of the columns are no account.
  const body = rows.length > 1 && rows[0].slice(1).some(Boolean) && !hasFigure(rows[0]) && rows.slice(1).some(hasFigure) ? rows.slice(1) : rows;
  return body.map(([name, ...cells]) => {
    const amount = cells.find((cell) => /\d/.test(cell)) ?? "";
    const owed = /\bcr\b/i.test(cells.join(" ").replace(/(\d)(cr|dr)/gi, "$1 $2"));
    const minus = /^[₹\s]*[-−(]/.test(amount);
    return { ...newAccountLine(), name, amountText: (/[\d,]+(\.\d+)?/.exec(amount)?.[0] ?? "").replace(/,/g, ""), type: owed !== minus ? "DR" : "CR" };
  });
}

/** Makes them all, each with its opening entry. */
export function makeAccounts(draft: YearDraft, accounts: AccountToMake[], openDate: Date) {
  accounts.forEach(({ name, groupId, opening }) => {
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

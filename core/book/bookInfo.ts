import { ifscLabel, parseIfsc } from "../utils/ifsc";
import type { AccountBook } from "../account/_schema";
import type { LedgerBook } from "../ledger/_schema";

export type BookDetail = { label: string; value: string; display?: string };

/** The details of a book worth copying (name, group, bank details, note), in reading order. */
export function bookDetails(book: AccountBook | LedgerBook, groupName?: string): BookDetail[] {
  const account = book.recordType === "account-book" ? (book as AccountBook) : null;
  const ifsc = parseIfsc(account?.ifscCode);
  const rows: (BookDetail | null)[] = [
    { label: "Name", value: book.name },
    groupName ? { label: "Group", value: groupName } : null,
    account?.accountNumber ? { label: "A/c no.", value: account.accountNumber } : null,
    ifsc ? { label: "IFSC", value: ifsc.code, display: ifscLabel(ifsc.code) } : null,
    ifsc?.bank ? { label: "Bank", value: ifsc.bank } : null,
    ifsc?.valid ? { label: "Branch code", value: ifsc.branchCode } : null,
    book.description ? { label: "Note", value: book.description } : null,
  ];
  return rows.filter((row): row is BookDetail => !!row);
}

/** All details as plain lines, ready to paste into a message or a form. */
export function bookDetailsText(details: BookDetail[]) {
  return details.map((row) => `${row.label}: ${row.value}`).join("\n");
}

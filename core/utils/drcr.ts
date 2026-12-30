import { currency } from "@/schema-utils";

/**
 * Indian-accounting side labels.
 *
 * The app stores a positive balance when a book has gained (money held in an
 * account, capital or income in a ledger). Shown the Indian way:
 * - Accounts (cash, bank, assets — Balance Sheet side): positive = Dr, negative = Cr.
 * - Ledgers (capital, income, expense — Capital A/c side): positive = Cr, negative = Dr.
 * Only the label changes; stored values and totals stay as they are.
 */
export type BookKind = "account" | "ledger";

export function drCr(balance: number, kind: BookKind): "Dr" | "Cr" {
  if (kind === "account") {
    return balance >= 0 ? "Dr" : "Cr";
  }
  return balance >= 0 ? "Cr" : "Dr";
}

/**
 * The two sides as they stand on every page, in the PDF and in Excel, as in the
 * import template: Cr on the left, Dr on the right.
 */
export const CR_DR = ["Cr", "Dr"] as const;

/** What is minus and what is plus, in that order: an account owes on its Cr side, a ledger earns on it. */
export const crThenDr = <T>(minus: T, plus: T, kind: BookKind): [cr: T, dr: T] => (kind === "account" ? [minus, plus] : [plus, minus]);

/**
 * The word before the other book's name in an entry. The owner reads it as
 * "By" on the Dr side and "To" on the Cr side; change it here only.
 */
export function toBy(side: "Dr" | "Cr"): "To" | "By" {
  return side === "Dr" ? "By" : "To";
}

export function kindOfRecord(recordType?: string): BookKind {
  return recordType === "account-book" ? "account" : "ledger";
}

/** "₹1,000.00 Dr" */
export function money(balance: number, kind: BookKind) {
  return `${currency(balance).trim()} ${drCr(balance, kind)}`;
}

/** Colour for a balance: green when the book has gained, red when it has lost. */
export function balanceColor(balance: number) {
  return balance >= 0 ? "success.main" : "error.main";
}

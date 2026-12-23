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

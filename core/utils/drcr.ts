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
 * The two sides of a book as an Indian ledger has them, on every page, in the
 * PDF and in Excel: Dr on the left, Cr on the right. Only the Balance Sheet
 * stands the other way round, Liabilities before Assets.
 */
export const DR_CR = ["Dr", "Cr"] as const;

/** What went out of a book and what came into it, as those two sides: an account gains on its Dr side, a ledger on its Cr side. */
export const drThenCr = <T>(minus: T, plus: T, kind: BookKind): [dr: T, cr: T] => (kind === "account" ? [plus, minus] : [minus, plus]);

/**
 * Where the money went in plain words, on the screen, in the PDF and in Excel:
 * into a book on its Dr side "From Fees", out of it on its Cr side "To Tea".
 * Not the To and By of a ledger, which read the other way round.
 */
export function fromTo(side: "Dr" | "Cr"): "From" | "To" {
  return side === "Dr" ? "From" : "To";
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

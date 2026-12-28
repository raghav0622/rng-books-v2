import type { Payment } from "./readPayment";

/** The boxes of the entry form. */
export type EntryValues = {
  bookId: string | null;
  linkedId: string | null;
  dateText: string;
  amountText: string;
  type: "CR" | "DR";
  particular: string;
  reference: string;
};

/**
 * What a payment's picture puts in the form: only boxes that are still as the
 * form opened (`start`). What was typed or picked by hand stays.
 */
export function fillFromPayment(
  payment: Payment,
  have: EntryValues,
  start: EntryValues,
  given: {
    /** The own account the picture names. */
    own?: string;
    /** The payment's day as the form writes it; missing when it is outside the year. */
    dateText?: string;
    /** The entry was opened on a ledger's own page: it is for that ledger. */
    ownBookPage: boolean;
  }
): Partial<EntryValues> {
  const next: Partial<EntryValues> = {};
  if (payment.amount !== undefined && !have.amountText.trim()) next.amountText = String(payment.amount);
  // An account and a ledger both go down when money is paid, so the type fits either book.
  if (payment.type && have.type === start.type) next.type = payment.type;
  if (given.dateText && have.dateText === start.dateText) next.dateText = given.dateText;
  if (payment.name && !have.particular.trim()) next.particular = payment.name;
  if (payment.reference && !have.reference.trim()) next.reference = payment.reference;
  const { own } = given;
  if (own && own !== have.bookId && own !== have.linkedId && have.bookId === start.bookId) {
    if (!given.ownBookPage) next.bookId = own;
    else if (!have.linkedId) next.linkedId = own;
  }
  return next;
}

/** The boxes as they were before the picture, without those changed by hand since. */
export function takeBack(filled: Partial<EntryValues>, before: EntryValues, now: EntryValues): Partial<EntryValues> {
  const keys = (Object.keys(filled) as (keyof EntryValues)[]).filter((key) => now[key] === filled[key]);
  return Object.fromEntries(keys.map((key) => [key, before[key]]));
}

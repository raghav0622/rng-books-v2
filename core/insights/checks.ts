import dayjs from "dayjs";
import { GroupKind, bookKind } from "./classify";

type Row = {
  id: string;
  date: Date | { toDate(): Date } | string;
  type: "CR" | "DR";
  amount: number;
  particular?: string | null;
  primaryBook?: string;
  secondaryBook?: string | null;
  transacionCategory?: string;
  nextBalance?: number;
};

export type CheckBook = {
  id: string;
  name: string;
  group: string;
  balance: number;
  recordType: "account-book" | "ledger-book";
  transactions: Row[];
};

export type CheckItem = { label: string; detail?: string; bookId?: string; kind?: "account" | "ledger"; amount?: number };

export type Finding = {
  id: string;
  level: "warn" | "info";
  title: string;
  why: string;
  items: CheckItem[];
};

const toDate = (value: Row["date"]) =>
  value instanceof Date ? value : typeof value === "string" ? new Date(value) : value.toDate();
const day = (value: Row["date"]) => dayjs(toDate(value)).format("DD-MM-YY");
const rupees = (value: number) => "₹" + Math.abs(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export const NO_NARRATION_ABOVE = 10000;
/** Income Tax s.40A(3): a cash payment for an expense above ₹10,000 in a day is disallowed. */
export const CASH_EXPENSE_LIMIT = 10000;
/** Income Tax s.269ST: ₹2,00,000 or more received in cash in one go is not allowed. */
export const CASH_RECEIPT_LIMIT = 200000;

/** Every entry once, from the book lines, with its books on both sides. */
function uniqueEntries(books: CheckBook[]) {
  const seen = new Map<string, Row>();
  books.forEach((book) =>
    book.transactions.forEach((row) => {
      if ((row.transacionCategory ?? "simple") !== "simple" || seen.has(row.id)) return;
      seen.set(row.id, row);
    })
  );
  return Array.from(seen.values());
}

/**
 * Things worth a second look in one year's books. Nothing is changed; each
 * finding names the books or entries so they can be opened and fixed.
 */
export function checkBooks(
  accounts: CheckBook[],
  ledgers: CheckBook[],
  groups: { id: string; name: string; group?: string }[],
  today = new Date()
): Finding[] {
  const books = [...accounts, ...ledgers];
  const byId = new Map(books.map((book) => [book.id, book]));
  const kindOf = new Map<string, GroupKind>(books.map((book) => [book.id, bookKind(book, groups)]));
  const name = (id?: string | null) => (id ? byId.get(id)?.name ?? "?" : "?");
  const ref = (book: CheckBook): Pick<CheckItem, "bookId" | "kind"> => ({
    bookId: book.id,
    kind: book.recordType === "account-book" ? "account" : "ledger",
  });
  const entries = uniqueEntries(books);
  const findings: Finding[] = [];
  const add = (finding: Finding) => finding.items.length && findings.push(finding);

  // Suspense must be cleared before the year is closed.
  add({
    id: "suspense",
    level: "warn",
    title: "Suspense not cleared",
    why: "A suspense balance means some amount is not yet put in its right book.",
    items: books
      .filter((book) => kindOf.get(book.id) === "suspense" && Math.abs(book.balance) >= 0.01)
      .map((book) => ({ label: book.name, amount: book.balance, ...ref(book) })),
  });

  // Cash can never be negative; a bank (not an OD) rarely is.
  const below: CheckItem[] = [];
  accounts.forEach((book) => {
    const kind = kindOf.get(book.id);
    if (kind !== "cash" && kind !== "bank") return;
    const first = book.transactions.find((row) => (row.nextBalance ?? 0) < -0.005);
    if (first) {
      below.push({
        label: book.name,
        detail: `Went below zero on ${day(first.date)} (${rupees(first.nextBalance ?? 0)} Cr). An entry is missing or dated wrong.`,
        ...ref(book),
      });
    }
  });
  add({ id: "negative-cash", level: "warn", title: "Cash or bank below zero", why: "You cannot spend money you do not have: some receipt is missing, or a payment is dated too early.", items: below });

  // Balances on the side they should not be on.
  const wrongSide: CheckItem[] = [];
  books.forEach((book) => {
    const kind = kindOf.get(book.id);
    // Accounts: + is Dr. Ledgers: + is Cr.
    const dr = book.recordType === "account-book" ? book.balance > 0.005 : book.balance < -0.005;
    const cr = book.recordType === "account-book" ? book.balance < -0.005 : book.balance > 0.005;
    let note: string | null = null;
    if (kind === "expense" && cr) note = "An expense with a Cr balance";
    else if (kind === "income" && dr) note = "An income with a Dr balance";
    else if (kind === "fixed" && cr) note = "A fixed asset with a Cr balance";
    else if (kind === "debtors" && cr) note = "A debtor with a Cr balance (advance received?)";
    else if (kind === "creditors" && dr) note = "A creditor with a Dr balance (advance paid?)";
    if (note) wrongSide.push({ label: book.name, detail: note, amount: book.balance, ...ref(book) });
  });
  add({ id: "wrong-side", level: "warn", title: "Balance on the unusual side", why: "Often an entry posted with DR and CR swapped.", items: wrongSide });

  // Indian tax limits on cash.
  const cash = new Set(accounts.filter((book) => kindOf.get(book.id) === "cash").map((book) => book.id));
  const cashSide = (row: Row) => (row.primaryBook && cash.has(row.primaryBook) ? "primary" : row.secondaryBook && cash.has(row.secondaryBook) ? "secondary" : null);
  const cashOut: CheckItem[] = [];
  const cashIn: CheckItem[] = [];
  entries.forEach((row) => {
    const side = cashSide(row);
    if (!side) return;
    // The row is written from its primary book: CR there is money in.
    const into = side === "primary" ? row.type === "CR" : row.type === "DR";
    const other = side === "primary" ? row.secondaryBook : row.primaryBook;
    const otherKind = other ? kindOf.get(other) : undefined;
    if (!into && otherKind === "expense" && row.amount > CASH_EXPENSE_LIMIT) {
      cashOut.push({ label: `${day(row.date)} · ${name(other)}`, detail: row.particular ?? undefined, amount: row.amount });
    }
    if (into && row.amount >= CASH_RECEIPT_LIMIT) {
      cashIn.push({ label: `${day(row.date)} · ${name(other)}`, detail: row.particular ?? undefined, amount: row.amount });
    }
  });
  add({ id: "cash-40a3", level: "warn", title: "Cash expense above ₹10,000", why: "Under section 40A(3) such a cash payment is not allowed as an expense. Pay by bank or UPI.", items: cashOut });
  add({ id: "cash-269st", level: "warn", title: "Cash received ₹2,00,000 or more", why: "Section 269ST does not allow receiving this much in cash at once; a penalty equal to the amount can apply.", items: cashIn });

  // Same day, same amount, same two books.
  const groupsOf = new Map<string, Row[]>();
  entries.forEach((row) => {
    const pair = [row.primaryBook, row.secondaryBook].sort().join("|");
    const key = `${day(row.date)}|${Math.round(row.amount * 100)}|${pair}`;
    groupsOf.set(key, [...(groupsOf.get(key) ?? []), row]);
  });
  add({
    id: "duplicates",
    level: "warn",
    title: "Entered twice?",
    why: "Same day, same amount, same two books.",
    items: Array.from(groupsOf.values())
      .filter((rows) => rows.length > 1)
      .map((rows) => ({
        label: `${day(rows[0].date)} · ${name(rows[0].primaryBook)} ↔ ${name(rows[0].secondaryBook)}`,
        detail: `${rows.length} times`,
        amount: rows[0].amount,
      })),
  });

  add({
    id: "no-narration",
    level: "info",
    title: `No narration on entries above ₹${NO_NARRATION_ABOVE.toLocaleString("en-IN")}`,
    why: "A line of narration saves a lot of questions at audit time.",
    items: entries
      .filter((row) => row.amount > NO_NARRATION_ABOVE && !row.particular?.trim())
      .sort((a, b) => toDate(a.date).getTime() - toDate(b.date).getTime())
      .map((row) => ({ label: `${day(row.date)} · ${name(row.primaryBook)} ↔ ${name(row.secondaryBook)}`, amount: row.amount })),
  });

  add({
    id: "future",
    level: "info",
    title: "Dated after today",
    why: "Fine for a post-dated cheque; otherwise the date may be a typo.",
    items: entries
      .filter((row) => dayjs(toDate(row.date)).isAfter(dayjs(today), "day"))
      .map((row) => ({ label: `${day(row.date)} · ${name(row.primaryBook)} ↔ ${name(row.secondaryBook)}`, amount: row.amount })),
  });

  add({
    id: "unused",
    level: "info",
    title: "Books with no entries",
    why: "Not wrong, but they can be deleted to keep the lists short.",
    items: books
      .filter((book) => book.transactions.length === 0 && Math.abs(book.balance) < 0.005)
      .map((book) => ({ label: book.name, ...ref(book) })),
  });

  return findings;
}

/** Opening of each account against last year's closing (ids carry across years). */
export function openingMismatches(
  accounts: CheckBook[],
  lastYearBalances: Map<string, number>
): CheckItem[] {
  return accounts
    .filter((book) => lastYearBalances.has(book.id))
    .map((book) => {
      const opening = book.transactions
        .filter((row) => row.transacionCategory === "open")
        .reduce((sum, row) => sum + (row.type === "CR" ? row.amount : -row.amount), 0);
      const closing = lastYearBalances.get(book.id)!;
      return { book, opening, closing };
    })
    .filter(({ opening, closing }) => Math.abs(opening - closing) >= 0.01)
    .map(({ book, opening, closing }) => ({
      label: book.name,
      detail: `Opening ${rupees(opening)} ${opening >= 0 ? "Dr" : "Cr"}, last year closed at ${rupees(closing)} ${closing >= 0 ? "Dr" : "Cr"}`,
      bookId: book.id,
      kind: "account" as const,
    }));
}

import dayjs from "dayjs";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID } from "../group/_schema";
import { CASH_EXPENSE_LIMIT, CASH_LOAN_LIMIT, CASH_RECEIPT_LIMIT, Facts, NO_NARRATION_ABOVE, areTwo, dayNumber, dayOf, isBankLoan, isMoney, isSimple, isWallet, monthOf, rupees } from "./checkRule";
import { GroupKind, bookKind } from "./classify";
import { DEEP_CHECKS, deepChecks } from "./deepChecks";

export type Row = {
  id: string;
  date: Date | { toDate(): Date } | string;
  type: "CR" | "DR";
  amount: number;
  particular?: string | null;
  primaryBook?: string;
  secondaryBook?: string | null;
  transacionCategory?: string;
  nextBalance?: number;
  reference?: string | null;
  /** The same on the entries of one payment that went to several books. */
  split?: string | null;
  bills?: unknown[] | null;
};

export type CheckBook = {
  id: string;
  name: string;
  group: string;
  balance: number;
  recordType: "account-book" | "ledger-book";
  transactions: Row[];
  accountNumber?: string | null;
  ifscCode?: string | null;
};

export type CheckItem = {
  label: string;
  detail?: string;
  bookId?: string;
  kind?: "account" | "ledger";
  amount?: number;
  /** The entry behind it, so it can be opened and fixed on the spot. */
  entry?: unknown;
  /** All the entries it is about, when there is more than one: each is shown. */
  entries?: unknown[];
  /** Names this line within its check, so a comment stays with it. */
  key?: string;
  /** What "fine" was said about; when it changes the line is shown again. */
  sign?: string;
};

export type Finding = {
  id: string;
  level: "warn" | "info";
  title: string;
  why: string;
  items: CheckItem[];
};

const toDate = (value: Row["date"]) =>
  value instanceof Date ? value : typeof value === "string" ? new Date(value) : value.toDate();
const day = (value: Row["date"]) => dayOf(toDate(value));

/** Sections on cash. The Income-tax Act, 2025 is in force from 1 April 2026 and numbers them anew. */
export function cashSections(yearStart?: Date) {
  return yearStart && yearStart >= new Date(2026, 3, 1)
    ? { expense: "36(4)", taken: "185", repaid: "188", received: "186", was: { expense: " (earlier 40A(3))", loan: " (earlier 269SS and 269T)", received: " (earlier 269ST)" } }
    : { expense: "40A(3)", taken: "269SS", repaid: "269T", received: "269ST", was: { expense: "", loan: "", received: "" } };
}
// Built from text: the compiler target does not take the u flag in a literal.
const NOT_WORDS = new RegExp("[^\\p{L}\\p{N}\\p{M}]+", "gu");
const NOT_LETTERS = new RegExp("[^\\p{L}\\p{N}\\p{M}]", "gu");
/** Cash put in one savings account in a year from which the bank reports it to the tax department. */
export const CASH_DEPOSIT_REPORTED = 1000000;
/** Cash in hand from here on is something an auditor asks about. */
export const CASH_HELD_HIGH = 200000;
/** An asset's bill is needed later, for depreciation and when it is sold. */
export const ASSET_BILL_ABOVE = 10000;
/** Days without any entry in the books, and in one bank account, that are worth a look. */
const QUIET_DAYS = 15;
const QUIET_BANK_DAYS = 45;
/** Smaller amounts repeat too often to be worth asking about. */
const MAYBE_TWICE_ABOVE = 1000;

/** From here on a bank payment should carry its cheque or UPI number. */
export const NO_REFERENCE_ABOVE = 50000;
const STILL_DAYS = 180;
const ASSET_WORDS = /\b(laptop|computer|printer|scanner|mobile|iphone|ipad|furniture|sofa|almirah|fridge|refrigerator|air conditioner|television|scooter|motorcycle|camera|generator|inverter|machinery)\b/i;
const NOT_BUYING = /\b(repair|repairs|repairing|rent|service|servicing|emi|insurance|amc|maintenance|recharge|bill|interest)\b/i;

/** Every check there is, in words for the "all fine" list. */
export const CHECKS: { id: string; label: string }[] = [
  { id: "one-sided", label: "Every entry agrees in both its books" },
  { id: "lost", label: "No entry missing from its books" },
  { id: "no-record", label: "Every entry of the year is saved" },
  { id: "balance", label: "Every balance agrees with its entries" },
  { id: "outside-year", label: "No date outside the year" },
  { id: "opening-twice", label: "One opening balance in each book" },
  { id: "opening-date", label: "Openings dated on the first day" },
  { id: "zero-amount", label: "Every entry has an amount" },
  { id: "suspense", label: "Suspense is zero" },
  { id: "negative-cash", label: "Cash and bank never below zero" },
  { id: "wrong-side", label: "Balances on their usual side" },
  { id: "cash-40a3", label: "No cash expense above ₹10,000" },
  { id: "cash-split", label: "No cash payment split over one day" },
  { id: "cash-loan", label: "No cash loan of ₹20,000 or more" },
  { id: "cash-269st", label: "No cash receipt of ₹2 lakh or more" },
  { id: "cash-deposit", label: "Cash deposits under ₹10 lakh in a bank" },
  { id: "cash-high", label: "Cash in hand never very high" },
  { id: "duplicates", label: "No entry posted twice" },
  { id: "same-reference", label: "No cheque or UPI ref used twice" },
  { id: "maybe-twice", label: "No look-alike entries" },
  { id: "reversed", label: "No entry and its reverse" },
  { id: "entry-side", label: "No entry on the unusual side" },
  { id: "other-ledger", label: "Narrations agree with their ledger" },
  { id: "usual-ledger", label: "One narration, one ledger" },
  { id: "unusual-amount", label: "No amount far above the usual" },
  { id: "missed-month", label: "No month missed in regular entries" },
  { id: "quiet-days", label: "No long gap without entries" },
  { id: "bank-stale", label: "Every bank is up to date" },
  { id: "bank-interest", label: "Bank interest entered" },
  { id: "loan-interest", label: "Interest on loans entered" },
  { id: "still-balance", label: "No loan or supplier forgotten" },
  { id: "tiny-balance", label: "No few-rupee balances left" },
  { id: "depreciation", label: "Depreciation posted" },
  { id: "asset-bill", label: "Bills kept for assets bought" },
  { id: "asset-expense", label: "No asset put as an expense" },
  { id: "expense-bill", label: "Bills kept for big expenses" },
  { id: "no-reference", label: "Big bank entries have a ref" },
  { id: "no-narration", label: "Big entries have a narration" },
  { id: "future", label: "Nothing dated after today" },
  { id: "same-name", label: "No two books with one name" },
  { id: "no-group", label: "Every book is in a group" },
  { id: "unused", label: "No empty books" },
  ...DEEP_CHECKS,
];
/** Of those above, the ones that look at each book by itself. */
const PER_BOOK = ["balance", "opening-twice", "opening-date", "wrong-side", "same-name", "no-group", "unused"].length;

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
export function checkBooks(...args: Parameters<typeof runChecks>): Finding[] {
  return runChecks(...args).findings;
}

export type CheckRun = { findings: Finding[]; made: number; books: number; groups: number; months: number };

/** All checks. `made` counts each rule once for every book, group or month it was tried on. */
export function runChecks(
  accounts: CheckBook[],
  ledgers: CheckBook[],
  groups: { id: string; name: string; group?: string; type?: string }[],
  today = new Date(),
  year?: { start: Date; end: Date },
  /** Every entry of the year, to find those no book has any more. */
  all: Row[] = [],
  facts: Omit<Facts, "running"> = {}
): CheckRun {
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
  const add = (finding: Finding) => {
    if (!finding.items.length) return;
    const items = finding.items.map((item) => {
      const row = item.entry as Row | undefined;
      return {
        ...item,
        key: item.key ?? row?.id ?? item.bookId ?? item.label,
        sign: item.sign ?? (row ? `${day(row.date)}|${row.amount}|${[row.primaryBook, row.secondaryBook].sort().join("|")}` : ""),
      };
    });
    findings.push({ ...finding, items });
  };

  const both = (row: Row) => `${name(row.primaryBook)} ↔ ${name(row.secondaryBook)}`;
  const entryItem = (row: Row, detail = row.particular ?? undefined): CheckItem => ({
    label: `${day(row.date)} · ${both(row)}`,
    detail,
    amount: row.amount,
    entry: row,
  });
  const byDate = (a: Row, b: Row) => toDate(a.date).getTime() - toDate(b.date).getTime();

  // An entry is kept in both its books; the two copies must say the same.
  const copies = new Map<string, Map<string, Row>>();
  books.forEach((book) =>
    book.transactions.forEach((row) => {
      if (!copies.has(row.id)) copies.set(row.id, new Map());
      copies.get(row.id)!.set(book.id, row);
    })
  );
  add({
    id: "one-sided",
    level: "warn",
    title: "Entry does not agree in its two books",
    why: "This is what makes Dr and Cr differ. Press Find lost entries under Get entries back, or open the entry and save it again.",
    items: entries.flatMap((row) => {
      const held = copies.get(row.id)!;
      const lost = [row.primaryBook, row.secondaryBook].filter((id) => !id || !held.has(id));
      if (lost.length) {
        return [entryItem(row, lost.some((id) => !id || !byId.has(id)) ? "One of its books is no longer there" : `Not in ${lost.map(name).join(", ")}`)];
      }
      if (row.primaryBook === row.secondaryBook) return [entryItem(row, "Both sides are the same book")];
      const [a, b] = Array.from(held.values());
      if (Math.abs(a.amount - b.amount) >= 0.005) return [entryItem(row, `${rupees(a.amount)} in one book, ${rupees(b.amount)} in the other`)];
      if (day(a.date) !== day(b.date)) return [entryItem(row, `${day(a.date)} in one book, ${day(b.date)} in the other`)];
      return [];
    }),
  });
  add({
    id: "lost",
    level: "warn",
    title: "Entry missing from its books",
    why: "It is saved but neither of its books shows it. Press Find lost entries under Get entries back.",
    items: all
      .filter((row) => isSimple(row) && !copies.has(row.id) && byId.has(row.primaryBook ?? "") && byId.has(row.secondaryBook ?? ""))
      .map((row) => ({ ...entryItem(row), entry: undefined, key: row.id })),
  });
  // Without a connection the ones in no book, the opening capital too, may not have been read.
  const isRead = !facts.capital || all.some((row) => row.primaryBook === "capital");
  const saved = new Set(all.map((row) => row.id));
  const gone = isRead ? (facts.ids ?? []).filter((id) => !saved.has(id) && !copies.has(id)).length : 0;
  add({
    id: "no-record",
    level: "warn",
    title: "Entries gone from the year",
    why: "They are in the list of this year, but not saved any more. Look for them with From cloud backup under Get entries back.",
    items: gone ? [{ label: `${gone} ${gone === 1 ? "entry" : "entries"}`, key: "gone", sign: String(gone) }] : [],
  });
  add({
    id: "balance",
    level: "warn",
    title: "Balance does not agree with the entries",
    why: "The balance shown for the book is not what its entries add up to.",
    items: books.flatMap((book) => {
      const sum = book.transactions.reduce((total, row) => total + (row.type === "CR" ? row.amount : -row.amount), 0);
      if (Math.abs(sum - book.balance) < 0.01) return [];
      return [{ label: book.name, detail: `Entries add up to ${rupees(sum)}, the book says ${rupees(book.balance)}`, ...ref(book) }];
    }),
  });
  if (year) {
    const start = dayNumber(year.start);
    const end = dayNumber(year.end);
    add({
      id: "outside-year",
      level: "warn",
      title: "Dated outside this year",
      why: "The entry belongs to another financial year, or the year in its date is a typo.",
      items: entries
        .filter((row) => dayNumber(toDate(row.date)) < start || dayNumber(toDate(row.date)) > end)
        .map((row) => entryItem(row)),
    });
  }

  add({
    id: "opening-twice",
    level: "warn",
    title: "More than one opening balance",
    why: "A book has one opening balance. The second one adds to it, so the balance is wrong.",
    items: books.flatMap((book) => {
      const openings = book.transactions.filter((row) => row.transacionCategory === "open");
      return openings.length > 1
        ? [{ label: book.name, detail: `${openings.length} openings: ${openings.map((row) => rupees(row.amount)).join(", ")}`, sign: openings.map((row) => row.amount).join("|"), entries: openings, ...ref(book) }]
        : [];
    }),
  });

  // Suspense must be cleared before the year is closed.
  add({
    id: "suspense",
    level: "warn",
    title: "Suspense not cleared",
    why: "A suspense balance means some amount is not yet put in its right book.",
    items: books
      .filter((book) => kindOf.get(book.id) === "suspense" && Math.abs(book.balance) >= 0.01)
      .map((book) => ({ label: book.name, amount: book.balance, sign: String(Math.round(book.balance * 100)), ...ref(book) })),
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
        sign: `${day(first.date)}|${Math.round((first.nextBalance ?? 0) * 100)}`,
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
    else if (kind === "loans-taken" && dr) note = "A loan taken with a Dr balance (repaid too much?)";
    else if (kind === "loans-given" && cr) note = "A loan given with a Cr balance (got back too much?)";
    else if ((kind === "investments" || kind === "deposits") && cr) note = "An investment or deposit with a Cr balance";
    if (note) wrongSide.push({ label: book.name, detail: note, amount: book.balance, sign: note, ...ref(book) });
  });
  add({ id: "wrong-side", level: "warn", title: "Balance on the unusual side", why: "Often an entry posted with DR and CR swapped.", items: wrongSide });

  // Indian tax limits on cash.
  const law = cashSections(year?.start);
  const cash = new Set(accounts.filter((book) => kindOf.get(book.id) === "cash").map((book) => book.id));
  const cashSide = (row: Row) => (row.primaryBook && cash.has(row.primaryBook) ? "primary" : row.secondaryBook && cash.has(row.secondaryBook) ? "secondary" : null);
  const cashOut: CheckItem[] = [];
  const cashIn: CheckItem[] = [];
  const cashLoans: CheckItem[] = [];
  const smallCash = new Map<string, Row[]>();
  entries.forEach((row) => {
    const side = cashSide(row);
    if (!side) return;
    // The row is written from its primary book: CR there is money in.
    const into = side === "primary" ? row.type === "CR" : row.type === "DR";
    const other = side === "primary" ? row.secondaryBook : row.primaryBook;
    const otherKind = other ? kindOf.get(other) : undefined;
    if (!into && otherKind === "expense" && row.amount > CASH_EXPENSE_LIMIT) {
      cashOut.push({ label: `${day(row.date)} · ${name(other)}`, detail: row.particular ?? undefined, amount: row.amount, entry: row });
    } else if (!into && otherKind === "expense") {
      const key = `${day(row.date)}|${other}`;
      smallCash.set(key, [...(smallCash.get(key) ?? []), row]);
    }
    if (otherKind === "loans-taken" && row.amount >= CASH_LOAN_LIMIT && !isBankLoan(name(other))) {
      cashLoans.push({ label: `${day(row.date)} · ${name(other)}`, detail: into ? `Loan taken in cash (s.${law.taken})` : `Loan repaid in cash (s.${law.repaid})`, amount: row.amount, entry: row });
    }
    // Cash drawn from one's own bank is not a receipt.
    if (into && row.amount >= CASH_RECEIPT_LIMIT && !(otherKind && isMoney(otherKind))) {
      cashIn.push({ label: `${day(row.date)} · ${name(other)}`, detail: row.particular ?? undefined, amount: row.amount, entry: row });
    }
  });
  add({ id: "cash-40a3", level: "warn", title: "Cash expense above ₹10,000", why: `Under section ${law.expense}${law.was.expense} such a cash payment is not allowed as an expense. Pay by bank or UPI.`, items: cashOut });
  add({
    id: "cash-split",
    level: "warn",
    title: "Cash paid in parts, above ₹10,000 in a day",
    why: `Section ${law.expense}${law.was.expense} counts all cash paid to one person in a day together. Fine if these went to different people.`,
    items: Array.from(smallCash.values())
      .map((rows) => ({ rows, total: rows.reduce((sum, row) => sum + row.amount, 0) }))
      .filter(({ rows, total }) => rows.length > 1 && total > CASH_EXPENSE_LIMIT)
      .map(({ rows, total }) => {
        const other = rows[0].primaryBook && cash.has(rows[0].primaryBook) ? rows[0].secondaryBook : rows[0].primaryBook;
        const book = other ? byId.get(other) : undefined;
        return { label: `${day(rows[0].date)} · ${name(other)}`, detail: `${rows.length} payments`, amount: total, key: `${day(rows[0].date)}|${other}`, sign: String(total), entries: rows, ...(book ? ref(book) : {}) };
      }),
  });
  add({ id: "cash-loan", level: "warn", title: "Loan of ₹20,000 or more in cash", why: `Sections ${law.taken} and ${law.repaid}${law.was.loan} do not allow taking or repaying such a loan in cash; the penalty can equal the amount. A loan from a bank is exempt, and some cases, like close relatives, may be treated differently: ask your CA.`, items: cashLoans });
  add({ id: "cash-269st", level: "warn", title: "Cash received ₹2,00,000 or more", why: `Section ${law.received}${law.was.received} does not allow receiving this much in cash at once; a penalty equal to the amount can apply.`, items: cashIn });

  // Cash put in a bank over the year, and cash kept in hand.
  const deposited = new Map<string, number>();
  entries.forEach((row) => {
    const side = cashSide(row);
    const other = side === "primary" ? row.secondaryBook : row.primaryBook;
    if (!side || !other || kindOf.get(other) !== "bank") return;
    const into = side === "primary" ? row.type === "CR" : row.type === "DR";
    if (!into) deposited.set(other, (deposited.get(other) ?? 0) + row.amount);
  });
  add({
    id: "cash-deposit",
    level: "info",
    title: "Cash of ₹10 lakh or more put in one bank account",
    why: "The bank reports this to the Income Tax department for a savings account (₹50 lakh for a current account). Keep the source of the cash ready.",
    items: Array.from(deposited)
      .filter(([, total]) => total >= CASH_DEPOSIT_REPORTED)
      .map(([id, total]) => ({ label: name(id), detail: "Cash deposited in the year", amount: total, ...ref(byId.get(id)!) })),
  });
  add({
    id: "cash-high",
    level: "info",
    title: "A lot of cash in hand",
    why: "Above ₹2 lakh an auditor asks if the cash was really there. Maybe a payment or a deposit is not entered.",
    items: accounts.flatMap((book) => {
      if (kindOf.get(book.id) !== "cash" || !book.transactions.length) return [];
      const top = book.transactions.reduce((best, row) => ((row.nextBalance ?? 0) > (best.nextBalance ?? 0) ? row : best));
      const most = top.nextBalance ?? 0;
      return most > CASH_HELD_HIGH ? [{ label: book.name, detail: `Highest on ${day(top.date)}`, amount: most, ...ref(book) }] : [];
    }),
  });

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
        key: rows.map((row) => row.id).sort().join("+"),
        // The last one is the likely extra.
        entry: rows[rows.length - 1],
        entries: rows,
      })),
  });

  // One cheque number or UPI reference belongs to one payment.
  const byReference = new Map<string, Row[]>();
  entries.forEach((row) => {
    const key = (row.reference ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").replace(/upi|neft|imps|rtgs|cheque|chq|ref/g, "");
    // "UPI", "cash", "12": not a number of one payment.
    // The BSR code of a tax challan is the bank's branch, the same every time.
    if (key.length < 5 || !/[0-9]/.test(key) || /^bsr[a-z]*\d{7}$/.test(key)) return;
    byReference.set(key, [...(byReference.get(key) ?? []), row]);
  });
  add({
    id: "same-reference",
    level: "warn",
    title: "Same cheque or UPI ref used twice",
    why: "One reference is one payment. Maybe it was entered twice.",
    items: Array.from(byReference.values())
      .filter(areTwo)
      .flatMap((rows) => [...rows].sort(byDate).map((row) => entryItem(row, `Ref ${row.reference}`))),
  });

  // Not the same entry twice, but close to it.
  const likely: CheckItem[] = [];
  const bySide = new Map<string, Row[]>();
  entries.forEach((row) => {
    if (row.amount < MAYBE_TWICE_ABOVE) return;
    [row.primaryBook, row.secondaryBook].forEach((id) => {
      if (!id || byId.get(id)?.recordType !== "account-book") return;
      // Money in and money out of the same amount are two things.
      const into = (row.primaryBook === id) === (row.type === "CR");
      const key = `${id}|${into}|${Math.round(row.amount * 100)}`;
      bySide.set(key, [...(bySide.get(key) ?? []), row]);
    });
  });
  const told = new Set<string>();
  bySide.forEach((rows) => {
    const sorted = [...rows].sort(byDate);
    sorted.forEach((row, index) => {
      const before = sorted[index - 1];
      if (!before || told.has(row.id) || !areTwo([before, row])) return;
      const pair = (r: Row) => [r.primaryBook, r.secondaryBook].sort().join("|");
      const gap = dayNumber(toDate(row.date)) - dayNumber(toDate(before.date));
      const same = pair(row) === pair(before);
      // Same books: a day or two apart. Other books: only on the same day.
      if (same ? gap < 1 || gap > 2 : gap !== 0) return;
      told.add(row.id);
      likely.push({ ...entryItem(row, same ? `Same amount on ${day(before.date)}` : `Same day and amount as ${both(before)}`), entries: [before, row] });
    });
  });
  add({ id: "maybe-twice", level: "info", title: "Looks like another entry", why: "Same amount within two days, or on the same day in another book. Maybe one payment entered twice.", items: likely });

  // The same amount back between the same two books within a few days.
  const reversed: CheckItem[] = [];
  const byPair = new Map<string, { row: Row; forward: boolean }[]>();
  [...entries].sort(byDate).forEach((row) => {
    if (row.amount < MAYBE_TWICE_ABOVE) return;
    const [first, second] = [row.primaryBook ?? "", row.secondaryBook ?? ""].sort();
    const key = `${first}|${second}|${Math.round(row.amount * 100)}`;
    const forward = (row.type === "CR") === (row.primaryBook === first);
    const seen = byPair.get(key) ?? [];
    const at = seen.findIndex((old) => old.forward !== forward && dayNumber(toDate(row.date)) - dayNumber(toDate(old.row.date)) <= 3);
    if (at >= 0) {
      reversed.push({ ...entryItem(row, `The other way on ${day(seen[at].row.date)}`), entries: [seen[at].row, row] });
      seen.splice(at, 1);
    } else {
      seen.push({ row, forward });
    }
    byPair.set(key, seen);
  });
  add({ id: "reversed", level: "info", title: "Entry and its reverse", why: "The same amount went one way and came back within three days. Fine for a refund; otherwise CR and DR may have been mixed up.", items: reversed });

  // One or two entries against the run of a ledger.
  const againstRun: CheckItem[] = [];
  ledgers.forEach((book) => {
    const kind = kindOf.get(book.id);
    if (kind !== "expense" && kind !== "income" && kind !== "drawings") return;
    // Ledgers: CR is Cr. Income is Cr, an expense Dr.
    const usual = kind === "income" ? "CR" : "DR";
    const rows = book.transactions.filter(isSimple);
    const odd = rows.filter((row) => row.type !== usual);
    if (!odd.length || odd.length > 2 || rows.length - odd.length < 5) return;
    odd.forEach((row) => againstRun.push(entryItem(row, `${row.type === "CR" ? "Cr" : "Dr"} in ${book.name}, the rest are ${usual === "CR" ? "Cr" : "Dr"}`)));
  });
  add({ id: "entry-side", level: "info", title: "Entry on the unusual side", why: "One or two entries go against all the others in the ledger. Fine for a refund; otherwise CR and DR are swapped.", items: againstRun });

  // "petrol" written on an entry in Food, while there is a Petrol ledger.
  const words = (text: string) => ` ${text.toLowerCase().replace(NOT_WORDS, " ").trim()} `;
  const ledgerNames = ledgers.map((book) => ({ book, words: words(book.name) })).filter((item) => item.words.trim().length >= 4);
  const elsewhere: CheckItem[] = [];
  entries.forEach((row) => {
    const own = [row.primaryBook, row.secondaryBook].map((id) => (id ? byId.get(id) : undefined));
    const ledger = own.find((book) => book?.recordType === "ledger-book");
    if (!ledger || !row.particular) return;
    const text = words(row.particular);
    const ownName = words(ledger.name);
    if (text.includes(ownName)) return;
    const hit = ledgerNames.find((item) => !own.includes(item.book) && text.includes(item.words) && !ownName.includes(item.words) && !item.words.includes(ownName));
    if (hit) elsewhere.push({ ...entryItem(row), detail: `"${row.particular}" is in ${ledger.name}, and there is a ledger ${hit.book.name}` });
  });
  add({ id: "other-ledger", level: "info", title: "Maybe in the wrong ledger", why: "The narration has the name of another ledger.", items: elsewhere });

  // Ten times the usual: often one zero too many.
  const perLedger = new Map<string, Row[]>();
  entries.forEach((row) =>
    [row.primaryBook, row.secondaryBook].forEach((id) => {
      if (id && byId.get(id)?.recordType === "ledger-book") perLedger.set(id, [...(perLedger.get(id) ?? []), row]);
    })
  );
  const unusual: CheckItem[] = [];
  const missed: CheckItem[] = [];
  perLedger.forEach((rows, id) => {
    const book = byId.get(id)!;
    const amounts = rows.map((row) => row.amount).sort((a, b) => a - b);
    const usual = amounts[Math.floor((amounts.length - 1) / 2)];
    if (rows.length >= 6) {
      rows
        .filter((row) => row.amount >= 5000 && row.amount >= usual * 10)
        .forEach((row) => unusual.push({ ...entryItem(row, `Usually about ${rupees(usual)} in ${book.name}`) }));
    }
    // About one entry a month, like rent, EMI or salary: which month has none?
    const months = new Set(rows.map((row) => monthOf(toDate(row.date))));
    const keys = Array.from(months).sort();
    const first = dayjs(keys[0] + "-01");
    const span = dayjs(keys[keys.length - 1] + "-01").diff(first, "month") + 1;
    const gaps = Array.from({ length: span }, (_, index) => first.add(index, "month")).filter((month) => !months.has(month.format("YYYY-MM")));
    if (months.size >= 4 && rows.length <= months.size * 1.5 && gaps.length && gaps.length <= 2 && gaps.length * 3 <= months.size) {
      missed.push({ label: book.name, detail: `Nothing in ${gaps.map((month) => month.format("MMM YYYY")).join(", ")}`, sign: gaps.map((month) => month.format("YYYY-MM")).join("|"), ...ref(book) });
    }
  });
  add({ id: "unusual-amount", level: "info", title: "Amount far above the usual", why: "Ten times or more what this ledger usually has. Maybe one zero too many.", items: unusual });
  add({ id: "missed-month", level: "info", title: "A month missed?", why: "These ledgers have an entry almost every month, like rent or EMI, but not in this one.", items: missed });

  // Work not yet entered. A running year is looked at up to today.
  const dates = Array.from(new Map(entries.map((row) => [day(row.date), toDate(row.date)])).values(), (date) => dayjs(date).startOf("day")).sort((a, b) => a.valueOf() - b.valueOf());
  const lastDay = year && dayjs(today).isAfter(dayjs(year.end)) ? dayjs(year.end).startOf("day") : dayjs(today).startOf("day");
  const quiet: CheckItem[] = [];
  if (entries.length >= 30) {
    [...dates, lastDay].forEach((date, index, all) => {
      const before = all[index - 1];
      if (!before) return;
      const days = date.diff(before, "day") - 1;
      if (days >= QUIET_DAYS) quiet.push({ label: `${before.add(1, "day").format("DD-MM-YY")} to ${date.subtract(1, "day").format("DD-MM-YY")}`, detail: `${days} days` });
    });
  }
  add({ id: "quiet-days", level: "info", title: "Days with nothing entered", why: "No entry in any book for over two weeks. Maybe these days were never entered.", items: quiet });
  add({
    id: "bank-stale",
    level: "info",
    title: "Bank not entered lately",
    why: "Most banks have something every month, if only interest or charges. Match it with the statement.",
    items: accounts.flatMap((book) => {
      const kind = kindOf.get(book.id);
      if ((kind !== "bank" && kind !== "od") || !book.transactions.length) return [];
      const last = book.transactions.reduce((latest, row) => (toDate(row.date) > toDate(latest.date) ? row : latest));
      const days = lastDay.diff(dayjs(toDate(last.date)).startOf("day"), "day");
      return days > QUIET_BANK_DAYS ? [{ label: book.name, detail: `Last entry on ${day(last.date)}, ${days} days before ${lastDay.format("DD-MM-YY")}`, sign: day(last.date), ...ref(book) }] : [];
    }),
  });

  // Fixed assets.
  const assets = accounts.filter((book) => kindOf.get(book.id) === "fixed");
  const depreciated = ledgers.some((book) => /deprec/i.test(book.name) && book.transactions.length > 0);
  if (year && !depreciated && !dayjs(today).isBefore(dayjs(year.end).subtract(1, "month"))) {
    add({
      id: "depreciation",
      level: "info",
      title: "Depreciation not posted",
      why: "The year is ending and no ledger called Depreciation has an entry. Land has none; ask your CA for the rates of the others.",
      items: assets.filter((book) => book.balance > 0.005).map((book) => ({ label: book.name, amount: book.balance, ...ref(book) })),
    });
  }
  const assetIds = new Set(assets.map((book) => book.id));
  add({
    id: "asset-bill",
    level: "info",
    title: "Asset bought, no bill kept",
    why: "The bill is needed for depreciation and when the asset is sold. Use Add attachment in the ⋮ menu.",
    items: entries
      .filter((row) => {
        if (row.amount < ASSET_BILL_ABOVE || row.bills?.length) return false;
        // Money into the asset's account: bought, not sold.
        const bought = row.type === "CR" ? row.primaryBook : row.secondaryBook;
        const paidFrom = row.type === "CR" ? row.secondaryBook : row.primaryBook;
        return !!bought && assetIds.has(bought) && !!paidFrom && byId.get(paidFrom)?.recordType === "account-book" && !assetIds.has(paidFrom);
      })
      .map((row) => entryItem(row)),
  });

  add({
    id: "no-narration",
    level: "info",
    title: `No narration on entries above ₹${NO_NARRATION_ABOVE.toLocaleString("en-IN")}`,
    why: "A line of narration saves a lot of questions at audit time.",
    items: entries
      .filter((row) => row.amount > NO_NARRATION_ABOVE && !row.particular?.trim())
      .sort((a, b) => toDate(a.date).getTime() - toDate(b.date).getTime())
      .map((row) => entryItem(row)),
  });

  add({
    id: "future",
    level: "info",
    title: "Dated after today",
    why: "Fine for a post-dated cheque; otherwise the date may be a typo.",
    items: entries
      .filter((row) => dayNumber(toDate(row.date)) > dayNumber(today))
      .map((row) => entryItem(row)),
  });

  const byName = new Map<string, CheckBook[]>();
  books.forEach((book) => {
    const key = book.name.toLowerCase().replace(NOT_LETTERS, "");
    if (key) byName.set(key, [...(byName.get(key) ?? []), book]);
  });
  add({
    id: "same-name",
    level: "info",
    title: "Two books with the same name",
    why: "Entries may be going to both. Keep one, or give them clearer names.",
    items: Array.from(byName.values())
      .filter((same) => same.length > 1)
      .flatMap((same) => same.map((book) => ({ label: book.name, detail: book.recordType === "account-book" ? "Account" : "Ledger", amount: book.balance, ...ref(book) }))),
  });

  if (year) {
    add({
      id: "opening-date",
      level: "warn",
      title: "Opening not on the first day",
      why: "An opening balance is what the book had when the year began. On a later date every balance before it is wrong.",
      items: books.flatMap((book) =>
        book.transactions
          .filter((row) => row.transacionCategory === "open" && day(row.date) !== day(year.start))
          .map((row) => ({ label: book.name, detail: `Opening is on ${day(row.date)}`, amount: row.amount, key: row.id, sign: day(row.date), ...ref(book) }))
      ),
    });
  }
  add({
    id: "zero-amount",
    level: "warn",
    title: "Entry with no amount",
    why: "It changes nothing in the books. Put the amount in, or delete it.",
    items: entries.filter((row) => !(row.amount > 0)).map((row) => entryItem(row)),
  });

  // The ledger on either side of an entry, and whether it is an expense.
  const ledgerOf = (row: Row) => [row.secondaryBook, row.primaryBook].map((id) => (id ? byId.get(id) : undefined)).find((book) => book?.recordType === "ledger-book");
  const isExpense = (row: Row) => {
    const book = ledgerOf(row);
    return !!book && kindOf.get(book.id) === "expense";
  };

  // The same words three times in one ledger and once in another.
  const byNarration = new Map<string, Map<string, Row[]>>();
  entries.forEach((row) => {
    const text = (row.particular ?? "").toLowerCase().replace(NOT_LETTERS, "").replace(/[0-9]/g, "");
    const book = ledgerOf(row);
    if (text.length < 4 || !book) return;
    const used = byNarration.get(text) ?? new Map<string, Row[]>();
    used.set(book.id, [...(used.get(book.id) ?? []), row]);
    byNarration.set(text, used);
  });
  add({
    id: "usual-ledger",
    level: "info",
    title: "Usually in another ledger",
    why: "The same narration is in one ledger again and again, but here in a different one.",
    items: Array.from(byNarration.values()).flatMap((used) => {
      const [[usualId, most], ...others] = Array.from(used).sort((a, b) => b[1].length - a[1].length);
      if (most.length < 3) return [];
      return others.filter(([, rows]) => rows.length === 1).map(([id, [row]]) => entryItem(row, `"${row.particular}" is in ${name(id)}, ${most.length} times in ${name(usualId)}`));
    }),
  });

  // Interest is easy to forget: nobody hands over a bill for it.
  const INTEREST = /interest|\bint\b|ब्याज/i;
  const since = (book: CheckBook) => (book.transactions.length ? lastDay.diff(dayjs(book.transactions.map((row) => toDate(row.date)).reduce((a, b) => (a < b ? a : b))).startOf("day"), "day") : 0);
  add({
    id: "bank-interest",
    level: "info",
    title: "No interest from the bank",
    why: "A savings account gets interest every quarter, and it is income. Fine for a current account.",
    items: accounts
      .filter((book) => kindOf.get(book.id) === "bank" && since(book) >= STILL_DAYS && !isWallet(book.name) && !/\bcurrent\b/i.test(book.name))
      .filter((book) => !book.transactions.some((row) => row.type === "CR" && (INTEREST.test(row.particular ?? "") || INTEREST.test(ledgerOf(row)?.name ?? ""))))
      .map((book) => ({ label: book.name, ...ref(book) })),
  });
  if (!ledgers.some((book) => kindOf.get(book.id) !== "income" && INTEREST.test(book.name) && book.transactions.length)) {
    add({
      id: "loan-interest",
      level: "info",
      title: "Loan with no interest entered",
      why: "An EMI is part loan and part interest; the interest is an expense. Fine if the loan has no interest.",
      items: accounts
        .filter((book) => kindOf.get(book.id) === "loans-taken" && Math.abs(book.balance) >= CASH_LOAN_LIMIT && since(book) >= STILL_DAYS)
        .filter((book) => !book.transactions.some((row) => INTEREST.test(row.particular ?? "")))
        .map((book) => ({ label: book.name, amount: book.balance, ...ref(book) })),
    });
  }

  const OWED = new Set<GroupKind>(["creditors", "loans-given", "loans-taken"]);
  add({
    id: "still-balance",
    level: "info",
    title: "Nothing moved for six months",
    why: "Money is still owed here but there is no entry for a long time. Ask for a confirmation, or a payment may be missing.",
    items: accounts.flatMap((book) => {
      if (!OWED.has(kindOf.get(book.id)!) || Math.abs(book.balance) < 10 || !book.transactions.length) return [];
      const last = book.transactions.reduce((latest, row) => (toDate(row.date) > toDate(latest.date) ? row : latest));
      if (lastDay.diff(dayjs(toDate(last.date)).startOf("day"), "day") < STILL_DAYS) return [];
      return [{ label: book.name, detail: `Last entry on ${day(last.date)}`, amount: book.balance, sign: `${day(last.date)}|${book.balance}`, ...ref(book) }];
    }),
  });
  add({
    id: "tiny-balance",
    level: "info",
    title: "A few rupees left over",
    why: "Usually a round-off or a small short payment. Post it to a Round off ledger and the account closes at zero.",
    items: accounts
      .filter((book) => (kindOf.get(book.id) === "debtors" || OWED.has(kindOf.get(book.id)!)) && Math.abs(book.balance) >= 0.005 && Math.abs(book.balance) < 10)
      .map((book) => ({ label: book.name, amount: book.balance, sign: String(Math.round(book.balance * 100)), ...ref(book) })),
  });

  add({
    id: "asset-expense",
    level: "info",
    title: "Maybe an asset, not an expense",
    why: "Something used for years goes in a Fixed Assets account and gets depreciation.",
    items: entries
      .filter((row) => row.amount >= ASSET_BILL_ABOVE && isExpense(row) && ASSET_WORDS.test(row.particular ?? "") && !NOT_BUYING.test(`${row.particular} ${ledgerOf(row)?.name}`))
      .map((row) => entryItem(row)),
  });
  // Only asked of someone who does keep bills, or notes references, here.
  if (entries.some((row) => row.bills?.length && isExpense(row))) {
    add({
      id: "expense-bill",
      level: "info",
      title: "Big expense, no bill kept",
      why: "Bills are kept with your other expenses. Use Add attachment in the ⋮ menu.",
      items: entries.filter((row) => row.amount >= ASSET_BILL_ABOVE && isExpense(row) && !row.bills?.length).map((row) => entryItem(row)),
    });
  }
  if (entries.filter((row) => row.reference?.trim()).length >= 10) {
    add({
      id: "no-reference",
      level: "info",
      title: "Big bank entry with no cheque or UPI ref",
      why: "The number makes it easy to match the entry with the bank statement.",
      items: entries
        .filter((row) => row.amount >= NO_REFERENCE_ABOVE && !row.reference?.trim() && [row.primaryBook, row.secondaryBook].some((id) => !!id && kindOf.get(id) === "bank"))
        .map((row) => entryItem(row)),
    });
  }

  add({
    id: "no-group",
    level: "info",
    title: "Books not in a group",
    why: "The group tells what a book is (cash, bank, expense). Without it the cash, bank and tax checks skip the book.",
    items: books
      .filter((book) => !book.group || book.group === BALANCE_SHEET_GROUP_ID || book.group === CAPITAL_ACCOUNT_GROUP_ID)
      .map((book) => ({ label: book.name, ...ref(book) })),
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

  const running = !!year && !dayjs(today).isAfter(dayjs(year.end), "day");
  const deep = deepChecks(accounts, ledgers, groups, (book) => kindOf.get(book.id) ?? "other", toDate, lastDay.toDate(), { ...facts, running });
  deep.findings.forEach(add);
  const made = CHECKS.length - DEEP_CHECKS.length + PER_BOOK * (books.length - 1) + deep.made;
  return { findings, made, books: deep.books, groups: deep.groups, months: deep.months };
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

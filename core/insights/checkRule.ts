import dayjs, { Dayjs } from "dayjs";
import type { RecurringEntry } from "../recurring/schedule";
import type { CheckBook, CheckItem, Row } from "./checks";
import type { GroupKind } from "./classify";
export { isMoney } from "./classify";

/** What the rules of Check books are made of, and the small helpers they share. */
export type GroupLike = { id: string; name: string; group?: string; type?: string; balance?: number };
/** `row` is the entry as it is in the book, for editing it. */
export type Line = Row & { row: Row; at: Dayjs; day: number; month: string; text: string; other?: CheckBook };
export type Book = {
  book: CheckBook;
  kind: GroupKind;
  isAccount: boolean;
  /** Every line, the opening too. */
  lines: Line[];
  /** Without the opening: what happened in the year. `months` and `sums` are of these. */
  own: Line[];
  months: Map<string, Line[]>;
  sums: Map<string, number>;
  /** About one entry a month, like rent, EMI or SIP. */
  isRegular: boolean;
};
/** What is known of the year besides its books. */
export type Facts = {
  /** Opening capital, + is Cr. */
  capital?: number;
  pan?: string;
  recurring?: RecurringEntry[];
  /** Ids of every entry the year should have. */
  ids?: string[];
  /** Today is in this year. */
  running?: boolean;
};
export type Context = {
  books: Book[];
  /** Every entry once, by date, without the openings. */
  entries: Line[];
  facts: Facts;
  kinds: Map<string, GroupKind>;
  groups: GroupLike[];
  children: Map<string, GroupLike[]>;
  kindOfGroup: (id: string) => GroupKind;
  /** From the first entry to the last one, today at most. */
  months: string[];
  until: Dayjs;
  /** Day number of the last entry, leaving out those dated after `until`. */
  lastDay: number;
  /** The month has ended, so nothing more is expected in it. */
  isOver: (month: string) => boolean;
  /** Books of a business, not only of a home. */
  isBusiness: boolean;
  /** Books in a group and in every group under it. */
  under: (id: string) => Book[];
  /** The same books by month: what came of it, and how many entries. Months with none are left out. */
  groupSums: (id: string) => { sums: Map<string, number>; counts: Map<string, number> };
  /** Entries of every month that has ended. */
  monthCounts: Map<string, number>;
  item: (line: Line, detail: string) => CheckItem;
};
/** Undefined: the rule does not apply here, so it does not count as a check made. */
export type Result = CheckItem[] | undefined;
export type Rule = { id: string; label: string; title: string; why: string; level?: "warn" } & (
  | { book: (book: Book, ctx: Context) => Result }
  | { bookMonth: (book: Book, month: string, ctx: Context) => Result }
  | { group: (group: GroupLike, ctx: Context) => Result }
  | { groupMonth: (group: GroupLike, month: string, ctx: Context) => Result }
  | { month: (month: string, ctx: Context) => Result }
  | { year: (ctx: Context) => Result }
);

/** Whether these are more than one payment: the parts of a split one are not. */
export const areTwo = (rows: Pick<Row, "id" | "split">[]) => new Set(rows.map((row) => row.split || row.id)).size > 1;

/** The two statements every group is under. */
export const ROOTS = new Set(["balance-sheet", "capital-account"]);
export const NO_NARRATION_ABOVE = 10000;
/** A cash payment for an expense above this in a day, to one person, is not allowed as an expense. */
export const CASH_EXPENSE_LIMIT = 10000;
/** This much or more received in cash at once is not allowed. */
export const CASH_RECEIPT_LIMIT = 200000;
/** From here on, counting all that is still unpaid, a loan is not taken or repaid in cash. */
export const CASH_LOAN_LIMIT = 20000;

const whole = new Intl.NumberFormat("en-IN");
const withPaise = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const rupees = (value: number) => {
  const paise = Math.round(Math.abs(value) * 100);
  return "₹" + (paise % 100 ? withPaise : whole).format(paise / 100);
};
export const total = (lines: { amount: number }[]) => lines.reduce((sum, line) => sum + line.amount, 0);
export const signed = (lines: Row[]) => lines.reduce((sum, line) => sum + (line.type === "CR" ? line.amount : -line.amount), 0);
export const monthName = (month: string) => dayjs(month + "-01").format("MMM YYYY");
const two = (value: number) => String(value).padStart(2, "0");
/** By hand: a year has thousands of dates, and dayjs takes far longer over each. */
export const dayOf = (at: Date) => `${two(at.getDate())}-${two(at.getMonth() + 1)}-${two(at.getFullYear() % 100)}`;
/** Days since 1970, so that two of them can be taken away from each other. */
export const dayNumber = (at: Date) => Math.round(Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) / 86400000);
export const monthOf = (at: Date) => `${at.getFullYear()}-${two(at.getMonth() + 1)}`;
export const dated = (at: Dayjs) => dayOf(at.toDate());
export const isSimple = (row: Row) => (row.transacionCategory ?? "simple") === "simple";
/** Kept with the banks, but has no account number, IFSC or interest. */
export const isWallet = (name: string) => /\b(wallet|paytm|phonepe|amazon pay|mobikwik|fastag|prepaid|sodexo)\b/i.test(name);
/** Money out of a cash or bank book, or a cost in a ledger. */
export const isOut = (line: Line) => line.type === "DR";
export const kindOf = (ctx: Context, book?: CheckBook): GroupKind => (book ? ctx.kinds.get(book.id) ?? "other" : "other");
export const plain = (name: string) => name.toLowerCase().replace(/\s+/g, " ").trim();

export const bookItem = ({ book }: Book, detail?: string, extra: Partial<CheckItem> = {}): CheckItem => ({
  label: book.name,
  detail,
  bookId: book.id,
  kind: book.recordType === "account-book" ? "account" : "ledger",
  sign: detail ?? "",
  ...extra,
});

export function groupBy<T>(list: T[], key: (item: T) => string): Map<string, T[]> {
  const found = new Map<string, T[]>();
  list.forEach((item) => {
    const at = key(item);
    const same = found.get(at);
    if (same) same.push(item);
    else found.set(at, [item]);
  });
  return found;
}

/** Entries with these words in the narration. */
export const words = (test: RegExp, applies: (book: Book, ctx: Context) => boolean, detail: string, when: (line: Line) => boolean = () => true) =>
  (book: Book, ctx: Context): Result =>
    applies(book, ctx) ? book.own.filter((line) => test.test(line.text) && when(line)).map((line) => ctx.item(line, `"${line.text}" ${detail}`)) : undefined;

/** The amount seen most often, and how many times. */
export function usualAmount(lines: { amount: number }[]): [number, number] {
  const count = new Map<number, number>();
  lines.forEach((line) => count.set(line.amount, (count.get(line.amount) ?? 0) + 1));
  return Array.from(count).sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
}

/** The usual amount of the other months, when this one is over three times that. */
export function usualWhenHigh(sums: Map<string, number>, month: string, least: number): number | undefined {
  const sum = Math.abs(sums.get(month) ?? 0);
  if (sums.size < 5 || sum < least) return undefined;
  const all = Array.from(sums.values()).reduce((value, item) => value + Math.abs(item), 0);
  const usual = (all - sum) / (sums.size - 1);
  return sum > usual * 3 ? usual : undefined;
}

/** The usual number of entries of the other months, when this one has not a quarter of that. */
export function usualWhenFew(counts: Map<string, number>, month: string, least: number): number | undefined {
  const others = Array.from(counts).filter(([other]) => other !== month);
  if (others.length < 4) return undefined;
  const usual = others.reduce((sum, [, count]) => sum + count, 0) / others.length;
  return usual >= least && (counts.get(month) ?? 0) < usual / 4 ? usual : undefined;
}

/** One letter added, dropped, changed or swapped. */
export function nearlySame(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  let end = 0;
  while (end < Math.min(a.length, b.length) - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  const left = a.slice(start, a.length - end);
  const right = b.slice(start, b.length - end);
  return left.length <= 1 && right.length <= 1 ? true : left.length === 2 && left === right[1] + right[0];
}

/** The same words in any order: "Fees AEC" and "AEC Fees", "Travel" and "Travel Exp.". */
export const sameWords = (name: string) =>
  Array.from(new Set(name.toLowerCase().replace(/\ba\/c\b/g, " ").split(/[^a-z0-9\u0900-\u097f]+/)))
    .filter((word) => word && !/^(ac|acc?t|accounts?|exp|expenses?|the|and|of)$/.test(word))
    .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word))
    .sort()
    .join(" ");

/** The same digits mixed up, or a zero more or less: 5,800 and 8,500, 850 and 8,500. */
export function digitsMixed(a: number, b: number): boolean {
  const digits = (value: number) => String(Math.round(value * 100)).replace(/0/g, "").split("").sort().join("");
  const one = digits(a);
  return a !== b && new Set(one).size > 1 && one === digits(b) && Math.max(a, b) <= Math.min(a, b) * 10;
}

/** Numbers in a narration that can be an amount: not those of a bill, flat or cheque, and not a year. */
export const amountsIn = (text: string) =>
  Array.from(text.matchAll(/\d[\d,]*(?:\.\d+)?/g)).flatMap((found) => {
    const number = Number(found[0].replace(/,/g, ""));
    const isNumberOf = /(?:\b(?:no|bill|inv|invoice|flat|plot|house|shop|room|ward|sector|ref|chq|cheque|challan|receipt|order|file|site|job|road|nh|a\/c)\b\.?|[#/-])\s*(?:no\b\.?)?[\s:#-]*$/i.test(text.slice(0, found.index));
    return isNumberOf || (Number.isInteger(number) && number > 1900 && number < 2100) ? [] : [number];
  });

/** Banks by the names people give their books, with the first letters of the IFSC. */
const BANKS: [RegExp, string][] = [
  [/\b(sbi|state bank)\b/i, "SBIN"],
  [/\b(bob|bank of baroda)\b/i, "BARB"],
  [/\b(boi|bank of india)\b/i, "BKID"],
  [/\bcanara\b/i, "CNRB"],
  [/\bcentral bank\b/i, "CBIN"],
  [/\bindian bank\b/i, "IDIB"],
  [/\b(iob|indian overseas)\b/i, "IOBA"],
  [/\b(pnb|punjab national)\b/i, "PUNB"],
  [/\buco\b/i, "UCBA"],
  [/\b(ubi|union bank)\b/i, "UBIN"],
  [/\bhdfc\b/i, "HDFC"],
  [/\bicici\b/i, "ICIC"],
  [/\baxis\b/i, "UTIB"],
  [/\bkotak\b/i, "KKBK"],
  [/\bindusind\b/i, "INDB"],
  [/\byes bank\b/i, "YESB"],
  [/\bidfc\b/i, "IDFB"],
  [/\bfederal bank\b/i, "FDRL"],
  [/\bidbi\b/i, "IBKL"],
];
export const bankOf = (name: string) => BANKS.find(([test]) => test.test(name))?.[1];
/** The limits on cash loans do not apply to a loan from a bank. */
export const isBankLoan = (name: string) => !!bankOf(name) || /\bbank\b/i.test(name);

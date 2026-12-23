import dayjs, { Dayjs } from "dayjs";
import { parseIfsc } from "../utils/ifsc";
import type { CheckBook, CheckItem, Finding, Row } from "./checks";
import { GroupKind, groupKind, kindOfGroupName } from "./classify";

/**
 * Rules tried on every book, on every book in every month, on every group with
 * all that is under it, and on every month. A rule answers undefined where it does not apply (an IFSC on a
 * cash book), so the count of checks is of those really made.
 */
type GroupLike = { id: string; name: string; group?: string; type?: string };
/** `row` is the entry as it is in the book, for editing it. */
type Line = Row & { row: Row; at: Dayjs; month: string; text: string; other?: CheckBook };
type Book = { book: CheckBook; kind: GroupKind; lines: Line[]; isAccount: boolean; months: Map<string, Line[]>; sums: Map<string, number>; isRegular: boolean };
type Context = {
  books: Book[];
  kinds: Map<string, GroupKind>;
  groups: GroupLike[];
  children: Map<string, GroupLike[]>;
  months: string[];
  /** Books in a group and in every group under it. */
  under: (id: string) => Book[];
  item: (line: Line, detail: string) => CheckItem;
};
type Result = CheckItem[] | undefined;
type Rule = { id: string; label: string; title: string; why: string; level?: "warn" } & (
  | { book: (book: Book, ctx: Context) => Result }
  | { group: (group: GroupLike, ctx: Context) => Result }
  | { month: (month: string, ctx: Context) => Result }
  /** Every book in every month. */
  | { bookMonth: (book: Book, month: string, ctx: Context) => Result }
);

const rupees = (value: number) => "₹" + Math.abs(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const total = (lines: { amount: number }[]) => lines.reduce((sum, line) => sum + line.amount, 0);
const signed = (lines: Row[]) => lines.reduce((sum, line) => sum + (line.type === "CR" ? line.amount : -line.amount), 0);
const monthName = (month: string) => dayjs(month + "-01").format("MMM YYYY");
const bookItem = ({ book }: Book, detail?: string, extra: Partial<CheckItem> = {}): CheckItem => ({
  label: book.name,
  detail,
  bookId: book.id,
  kind: book.recordType === "account-book" ? "account" : "ledger",
  sign: detail ?? "",
  ...extra,
});
const isMoney = (kind: GroupKind) => kind === "cash" || kind === "bank" || kind === "od";
/** Money out of a cash or bank book, or a cost in a ledger. */
const isOut = (line: Line) => line.type === "DR";

const DIGITAL = /\b(upi|neft|rtgs|imps|cheque|chq|gpay|google pay|phonepe|paytm|net ?banking|debit card|credit card)\b/i;
const CASH_WORDS = /\b(atm|cash withdraw\w*|cash wdl|cash deposit\w*|self withdraw\w*)\b/i;
const GOT = /\b(received|recd|rcvd|refund from|collected)\b/i;
const GAVE = /\b(paid|payment to|given to)\b/i;
const REFUND = /\b(refund|refunded|cashback|reversal|reversed)\b/i;
const PERSONAL = /\b(birthday|wedding|marriage|shaadi|movie|netflix|school fees?|tuition|honeymoon|jewell?ery)\b/i;
const OWN_TAX = /\b(income ?tax|advance tax|self assessment tax|wealth tax)\b/i;
const PENALTY = /\b(penalty|late fees?|traffic fine|challan fine|fine paid)\b/i;
const SAVING = /\b(mutual fund|sip|fixed deposit|fd|ppf|nps|shares?|gold bond|lic premium)\b/i;
const LOAN = /\b(loan (given|repaid|repayment|returned)|udhaar|udhar)\b/i;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const FOR_MONTH = /\b(?:for|of|month)\s+(jan(?:uary)?|feb(?:ruary)?|march|mar|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i;

const words = (test: RegExp, applies: (book: Book) => boolean, detail: string, when: (line: Line) => boolean = () => true) =>
  (book: Book, ctx: Context): Result =>
    applies(book) ? book.lines.filter((line) => test.test(line.text) && when(line)).map((line) => ctx.item(line, `"${line.text}" ${detail}`)) : undefined;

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
const plain = (name: string) => name.toLowerCase().replace(/\s+/g, " ").trim();

const RULES: Rule[] = [
  // Every book.
  {
    id: "running-balance", label: "Running balance adds up, line by line", level: "warn",
    title: "Running balance breaks", why: "From this line on the balance is not the one before plus the entry. Open and save the entry again.",
    book: (book, ctx) => {
      if (!book.lines.length || book.lines[0].nextBalance === undefined) return undefined;
      let sum = 0;
      const bad = book.lines.find((line) => {
        sum += line.type === "CR" ? line.amount : -line.amount;
        return Math.abs(sum - (line.nextBalance ?? 0)) >= 0.01;
      });
      return bad ? [{ ...ctx.item(bad, `In ${book.book.name}`), key: `${book.book.id}|${bad.id}` }] : [];
    },
  },
  {
    id: "line-twice", label: "No line repeated inside a book", level: "warn",
    title: "One entry counted twice in a book", why: "The same entry is on two lines of the book, so its balance is wrong.",
    book: (book, ctx) => {
      if (!book.lines.length) return undefined;
      const seen = new Set<string>();
      return book.lines.filter((line) => seen.size === seen.add(line.id).size).map((line) => ({ ...ctx.item(line, `In ${book.book.name}`), key: `${book.book.id}|${line.id}` }));
    },
  },
  {
    id: "date-order", label: "Entries in order of date",
    title: "Entries not in order of date", why: "The running balance goes line by line, so one late line can make cash look below zero. Move the line up or down in the book.",
    book: (book) => {
      if (book.lines.length < 2) return undefined;
      const late = book.lines.filter((line, index) => index > 0 && line.at.isBefore(book.lines[index - 1].at, "day"));
      return late.length ? [bookItem(book, `${late.length} ${late.length === 1 ? "line" : "lines"} after a later date, first ${late[0].at.format("DD-MM-YY")}`)] : [];
    },
  },
  {
    id: "name-spaces", label: "Clean book names",
    title: "Untidy book name", why: "Extra spaces or only numbers in a name make the book hard to find. Edit the name.",
    book: (book) => (book.book.name !== book.book.name.trim() || /\s{2,}/.test(book.book.name) || !/\D/.test(book.book.name.trim()) ? [bookItem(book, "Extra space, or no word in the name")] : []),
  },
  {
    id: "near-name", label: "No two names one letter apart",
    title: "Two names one letter apart", why: "Maybe one book made twice with a spelling mistake. If so, merge them.",
    book: (book, ctx) => {
      const name = plain(book.book.name);
      if (name.length < 6) return undefined;
      return ctx.books
        // Numbers differ on purpose: "TDS 25-26" and "TDS 26-27".
        .filter((other) => other.book.id > book.book.id && plain(other.book.name).replace(/\D/g, "") === name.replace(/\D/g, "") && nearlySame(name, plain(other.book.name)))
        .map((other) => bookItem(book, `and ${other.book.name}`, { key: `${book.book.id}|${other.book.id}` }));
    },
  },
  {
    id: "wrong-group", label: "Names agree with their group",
    title: "Group does not suit the name", why: "The group decides where a book shows in the statements and which checks it gets.",
    book: (book) => {
      const { name } = book.book;
      if (book.isAccount) {
        const says: GroupKind | null = /^(cash|petty cash)( in hand)?$/i.test(name.trim()) ? "cash" : /\b(bank|savings? a\/?c|current a\/?c)\b/i.test(name) && !/loan|fd|deposit|od|charges|card/i.test(name) ? "bank" : null;
        if (!says) return undefined;
        const fits = says === "cash" ? book.kind === "cash" : ["bank", "od", "deposits", "loans-taken", "suspense"].includes(book.kind);
        return fits ? [] : [bookItem(book, `Looks like ${says}, but is not in a ${says} group`)];
      }
      if (book.kind !== "income" && book.kind !== "expense") return undefined;
      if (book.kind === "expense" && /\b(income|received|earned)\b/i.test(name) && !/tax/i.test(name)) return [bookItem(book, "An income by its name, in an expense group")];
      if (book.kind === "income" && /\b(expenses?|paid|purchase)\b/i.test(name)) return [bookItem(book, "An expense by its name, in an income group")];
      return [];
    },
  },
  {
    id: "narration-missing", label: "Most entries have a narration",
    title: "Many entries without a narration", why: "In a year nobody will remember what these were for.",
    book: (book) => {
      const lines = book.lines.filter((line) => (line.transacionCategory ?? "simple") === "simple");
      if (book.isAccount || lines.length < 10) return undefined;
      const without = lines.filter((line) => !line.text).length;
      return without * 2 > lines.length ? [bookItem(book, `${without} of ${lines.length}`)] : [];
    },
  },
  {
    id: "month-name", label: "Month in the narration agrees with the date",
    title: "Narration names another month", why: "The narration is for a month that comes much after or before the date. Maybe the date or the month is wrong.",
    book: (book, ctx) => {
      if (book.isAccount || !book.lines.length) return undefined;
      return book.lines.flatMap((line) => {
        const said = FOR_MONTH.exec(line.text)?.[1];
        if (!said) return [];
        const apart = Math.abs(MONTHS.indexOf(said.slice(0, 3).toLowerCase()) - line.at.month());
        return Math.min(apart, 12 - apart) > 3 ? [ctx.item(line, line.text)] : [];
      });
    },
  },
  {
    id: "amount-said", label: "Amount in the narration agrees",
    title: "Narration has ten times or a tenth of the amount", why: "One zero too many or too few, in the entry or in the narration.",
    book: (book, ctx) => {
      if (book.isAccount || !book.lines.length) return undefined;
      return book.lines.flatMap((line) => {
        const numbers = (line.text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((part) => Number(part.replace(/,/g, "")));
        const off = line.amount >= 100 && !numbers.includes(line.amount) && numbers.some((number) => number >= 100 && (number === line.amount * 10 || number * 10 === line.amount));
        return off ? [ctx.item(line, line.text)] : [];
      });
    },
  },
  // Cash and bank.
  {
    id: "digital-cash", label: "No UPI or cheque in a cash book",
    title: "UPI or cheque in a cash book", why: "This money went from a bank, not from cash. Change the book.",
    book: (book, ctx) => (book.kind === "cash" ? book.lines.filter((line) => DIGITAL.test(`${line.text} ${line.reference ?? ""}`) && !isMoney(kindOf(ctx, line.other))).map((line) => ctx.item(line, line.text || `Ref ${line.reference}`)) : undefined),
  },
  {
    id: "cash-in-bank", label: "Cash taken out or put in goes to the cash book",
    title: "Cash taken out or put in, but not in the cash book", why: "Money from an ATM goes to Cash first, and is spent from there.",
    book: (book, ctx) => words(CASH_WORDS, ({ kind }) => kind === "bank" || kind === "od", "is not linked with a cash book", (line) => kindOf(ctx, line.other) !== "cash" && !/charge|fee/i.test(line.text))(book, ctx),
  },
  {
    id: "got-paid-out", label: "Money received is money in",
    title: "Says received, but money went out", why: "CR and DR may be swapped.",
    book: words(GOT, ({ kind }) => isMoney(kind), "is money out", (line) => isOut(line) && !GAVE.test(line.text) && !!line.other && line.other.recordType === "ledger-book"),
  },
  {
    id: "gave-paid-in", label: "Money paid is money out",
    title: "Says paid, but money came in", why: "CR and DR may be swapped.",
    book: words(GAVE, ({ kind }) => isMoney(kind), "is money in", (line) => !isOut(line) && !GOT.test(line.text) && !!line.other && line.other.recordType === "ledger-book" && !/paid by/i.test(line.text)),
  },
  {
    id: "cash-paise", label: "No paise in cash",
    title: "Paise in a cash entry", why: "Cash is hardly ever paid with paise. Maybe it was a bank payment, or a typo.",
    book: (book, ctx) => (book.kind === "cash" ? book.lines.filter((line) => Math.abs(line.amount - Math.round(line.amount)) > 0.004).map((line) => ctx.item(line, line.text)) : undefined),
  },
  {
    id: "bank-ifsc", label: "IFSC codes are right",
    title: "IFSC is not right", why: "An IFSC has 11 characters: 4 letters, a zero and 6 more.",
    book: (book) => {
      const code = parseIfsc((book.book as { ifscCode?: string }).ifscCode);
      return code ? (code.valid ? [] : [bookItem(book, code.code)]) : undefined;
    },
  },
  {
    id: "account-number", label: "No account number on two books",
    title: "Same account number on two books", why: "One bank account should be one book.",
    book: (book, ctx) => {
      const number = (item: Book) => ((item.book as { accountNumber?: string }).accountNumber ?? "").replace(/\W/g, "");
      if (number(book).length < 6) return undefined;
      return ctx.books.filter((other) => other.book.id > book.book.id && number(other) === number(book)).map((other) => bookItem(book, `and ${other.book.name}`));
    },
  },
  // Incomes and expenses.
  { id: "refund-side", label: "Refunds are on the right side", title: "Refund entered as an expense", why: "Money that came back is Cr in an expense ledger. CR and DR may be swapped.", book: words(REFUND, ({ kind }) => kind === "expense", "is Dr", (line) => isOut(line) && !/\bto\b/i.test(line.text)) },
  { id: "personal", label: "No home expense in business", title: "Maybe a personal expense", why: "A home expense goes in Drawings, not in the expenses of the business.", book: words(PERSONAL, ({ kind }) => kind === "expense", "is an expense") },
  { id: "own-tax", label: "Income tax not an expense", title: "Income tax put as an expense", why: "Your own income tax is not an expense of the business. It goes in Drawings or a tax account.", book: words(OWN_TAX, ({ kind }) => kind === "expense", "is an expense", (line) => !/consult|fees|filing|return|professional/i.test(line.text)) },
  { id: "penalty", label: "No penalty among expenses", title: "Penalty or fine among expenses", why: "Many penalties are not allowed as an expense. Keep them in a ledger of their own and ask your CA.", book: words(PENALTY, (book) => book.kind === "expense" && !/penal|fine/i.test(book.book.name), "is an expense") },
  { id: "saving-expense", label: "Investments not an expense", title: "Investment put as an expense", why: "This money is still yours. It goes in an Investments or Deposits account.", book: words(SAVING, ({ kind }) => kind === "expense", "is an expense", (line) => !/charge|interest|brokerage|fee/i.test(line.text)) },
  { id: "loan-expense", label: "Loans not an expense", title: "Loan put as an expense", why: "Giving or repaying a loan is not a cost. Only its interest is.", book: words(LOAN, ({ kind }) => kind === "expense" || kind === "income", "is in an income or expense ledger", (line) => !/interest|charge|fee/i.test(line.text)) },
  {
    id: "amount-changed", label: "Fixed monthly amounts stay the same",
    title: "A fixed amount changed once", why: "The same amount every month but this one. Maybe a typo, or a part is missing.",
    book: (book, ctx) => {
      if (!book.isRegular) return undefined;
      const count = new Map<number, number>();
      book.lines.forEach((line) => count.set(line.amount, (count.get(line.amount) ?? 0) + 1));
      const [usual, times] = Array.from(count).sort((a, b) => b[1] - a[1])[0];
      const odd = book.lines.filter((line) => line.amount !== usual);
      return times >= 4 && odd.length === 1 ? [ctx.item(odd[0], `Always ${rupees(usual)} in ${book.book.name}`)] : [];
    },
  },
  {
    id: "year-end-rush", label: "No rush of expenses in March",
    title: "Most of the year's expense is in March", why: "An auditor asks about this. Make sure the bills belong to this year.",
    book: (book) => {
      if (book.kind !== "expense" || book.lines.length < 5) return undefined;
      const march = total(book.lines.filter((line) => line.at.month() === 2));
      return march >= 50000 && march * 2 > total(book.lines) ? [bookItem(book, `${rupees(march)} of ${rupees(total(book.lines))}`)] : [];
    },
  },
  // Every book in every month.
  {
    id: "bank-month", label: "Every bank has entries every month",
    title: "Bank with an empty month", why: "The months before and after have entries. Look at the statement of this month.",
    bookMonth: (book, month, ctx) => {
      if (book.kind !== "bank" && book.kind !== "od") return undefined;
      const used = ctx.months.filter((item) => book.months.has(item));
      // A bank used now and then has many empty months; that is how it is.
      if (used.length < 4 || month < used[0] || month > used[used.length - 1]) return undefined;
      if (book.months.has(month)) return [];
      const empty = ctx.months.filter((item) => item > used[0] && item < used[used.length - 1] && !book.months.has(item)).length;
      return empty <= 3 && empty < used.length ? [bookItem(book, `Nothing in ${monthName(month)}`, { key: `${book.book.id}|${month}` })] : [];
    },
  },
  {
    id: "month-high", label: "No ledger far above its other months",
    title: "Far above the other months", why: "Three times the average of the other months in this ledger. Look for a wrong amount, or a yearly bill.",
    bookMonth: (book, month) => {
      if ((book.kind !== "expense" && book.kind !== "income") || book.months.size < 5 || !book.months.has(month)) return undefined;
      const sum = Math.abs(book.sums.get(month) ?? 0);
      const all = Array.from(book.sums.values()).reduce((value, item) => value + Math.abs(item), 0);
      const rest = (all - sum) / (book.sums.size - 1);
      return sum >= 20000 && sum > rest * 3 ? [bookItem(book, `${rupees(sum)} in ${monthName(month)}, usually about ${rupees(Math.round(rest))}`, { key: `${book.book.id}|${month}` })] : [];
    },
  },
  {
    id: "month-side", label: "Every ledger on its side every month",
    title: "A month on the unusual side", why: "More came back than went in this month (or the other way for an income). Maybe a refund, maybe CR and DR swapped.",
    bookMonth: (book, month) => {
      if ((book.kind !== "expense" && book.kind !== "income") || !book.months.has(month)) return undefined;
      const sum = book.sums.get(month) ?? 0;
      const odd = book.kind === "expense" ? sum > 0.5 : sum < -0.5;
      return odd ? [bookItem(book, `${rupees(sum)} ${sum > 0 ? "Cr" : "Dr"} in ${monthName(month)}`, { key: `${book.book.id}|${month}` })] : [];
    },
  },
  {
    id: "month-burst", label: "No month with far more entries in a ledger",
    title: "Far more entries than in other months", why: "Maybe the same bank statement or Excel file was imported twice.",
    bookMonth: (book, month) => {
      if (book.isAccount || book.months.size < 4 || !book.months.has(month)) return undefined;
      const count = book.months.get(month)!.length;
      const rest = (book.lines.length - count) / (book.months.size - 1);
      return count >= 10 && count > rest * 4 ? [bookItem(book, `${count} in ${monthName(month)}, usually about ${Math.round(rest)}`, { key: `${book.book.id}|${month}` })] : [];
    },
  },
  {
    id: "month-twice", label: "Monthly payments made once a month",
    title: "Monthly payment twice in one month", why: "Rent, EMI or salary is once a month here, but this month has the same amount twice.",
    bookMonth: (book, month, ctx) => {
      const lines = book.months.get(month);
      if (!book.isRegular || !lines) return undefined;
      const pair = lines.length === 2 && lines[0].amount === lines[1].amount && !lines[0].at.isSame(lines[1].at, "day");
      return pair ? [{ ...ctx.item(lines[1], `Also on ${lines[0].at.format("DD-MM-YY")} in ${book.book.name}`), entries: lines.map((line) => line.row) }] : [];
    },
  },
  // Every group, with all that is under it.
  {
    id: "group-parent", label: "Every group has its place", level: "warn",
    title: "Group is not under any main group", why: "Its books may not show in the statements. Edit the group and pick where it belongs.",
    group: (group, ctx) => {
      const byId = new Map(ctx.groups.map((item) => [item.id, item]));
      const seen = new Set([group.id]);
      let up = group.group;
      while (up && byId.has(up) && !seen.has(up)) {
        seen.add(up);
        up = byId.get(up)!.group;
      }
      return (up && ROOTS.has(up)) || Array.from(seen).some((id) => ROOTS.has(id)) ? [] : [{ label: group.name, detail: "Its main group is gone or goes in a circle", key: group.id }];
    },
  },
  {
    id: "group-type", label: "Accounts and ledgers in their own groups", level: "warn",
    title: "Account in a ledger group, or the other way", why: "It shows on the wrong statement. Move the book to a group of its kind.",
    group: (group, ctx) => {
      const own = ctx.books.filter((item) => item.book.group === group.id);
      if (!group.type || !own.length) return undefined;
      return own.filter((item) => item.isAccount !== (group.type === "Account")).map((item) => bookItem(item, `In ${group.name}`));
    },
  },
  {
    id: "group-name", label: "No two groups with one name",
    title: "Two groups with the same name", why: "Keep one of them, or give clearer names.",
    group: (group, ctx) => ctx.groups.filter((other) => other.id > group.id && plain(other.name) === plain(group.name)).map(() => ({ label: group.name, key: group.id })),
  },
  {
    id: "group-empty", label: "No empty group of your own",
    title: "Group with nothing under it", why: "Not wrong, but it can be deleted to keep the list short.",
    group: (group, ctx) => (group.id.startsWith("default-") ? undefined : ctx.under(group.id).length || ctx.children.get(group.id)?.length ? [] : [{ label: group.name, key: group.id }]),
  },
  {
    id: "group-mixed", label: "Groups under groups of their kind",
    title: "Group under one of the opposite kind", why: "An income group under expenses, or a loan taken under money given, makes the statement wrong.",
    group: (group, ctx) => {
      const own = kindOfGroupName(group);
      const above = groupKind(group.group, ctx.groups);
      if (own === "other" || above === "other") return undefined;
      const opposite = [["income", "expense"], ["debtors", "creditors"], ["loans-given", "loans-taken"], ["fixed", "loans-taken"]];
      return opposite.some((pair) => pair.includes(own) && pair.includes(above) && own !== above) ? [{ label: group.name, detail: `Under ${ctx.groups.find((item) => item.id === group.group)?.name}`, key: group.id }] : [];
    },
  },
  {
    id: "group-side", label: "Group totals on their usual side",
    title: "Group total on the unusual side", why: "All the books under this group together are on the side they should not be on.",
    group: (group, ctx) => {
      const kind = groupKind(group.id, ctx.groups);
      const under = ctx.under(group.id);
      const usual: Partial<Record<GroupKind, 1 | -1>> = { expense: -1, income: 1, fixed: 1, investments: 1, deposits: 1, debtors: 1, creditors: -1, cash: 1, bank: 1, "loans-taken": -1, "loans-given": 1 };
      if (under.length < 2 || !usual[kind]) return undefined;
      const sum = under.reduce((value, item) => value + item.book.balance, 0);
      const type = under[0].isAccount ? (sum > 0 ? "Dr" : "Cr") : sum > 0 ? "Cr" : "Dr";
      return sum * usual[kind]! < -0.5 ? [{ label: group.name, detail: `Total ${rupees(sum)} ${type}`, sign: String(Math.round(sum)), key: group.id }] : [];
    },
  },
  // Every month.
  {
    id: "month-agrees", label: "Dr and Cr agree in every month", level: "warn",
    title: "Dr and Cr do not agree in a month", why: "The entries of this month do not add up to zero, so one of them is only in one book. Press Find lost entries.",
    month: (month, ctx) => {
      const sum = ctx.books.reduce((value, item) => value + (item.isAccount ? 1 : -1) * signed((item.months.get(month) ?? []).filter((line) => (line.transacionCategory ?? "simple") === "simple")), 0);
      return Math.abs(sum) >= 0.01 ? [{ label: monthName(month), detail: `Off by ${rupees(sum)}`, key: month, sign: String(Math.round(sum * 100)) }] : [];
    },
  },
  {
    id: "month-few", label: "No month with very few entries",
    title: "Month with very few entries", why: "Much less than your other months. Maybe a part of it was never entered.",
    month: (month, ctx) => {
      // The running month is not over yet.
      if (ctx.months.length < 6 || month === ctx.months[ctx.months.length - 1]) return undefined;
      const count = (of: string) => new Set(ctx.books.flatMap((item) => (item.months.get(of) ?? []).map((line) => line.id))).size;
      const others = ctx.months.slice(0, -1).filter((other) => other !== month).map(count);
      const usual = others.reduce((sum, value) => sum + value, 0) / others.length;
      return usual >= 15 && count(month) < usual / 4 ? [{ label: monthName(month), detail: `${count(month)} entries, usually about ${Math.round(usual)}`, key: month, sign: String(count(month)) }] : [];
    },
  },
  {
    id: "month-expense", label: "No month with far higher expenses",
    title: "Expenses of a month far above the others", why: "Two and a half times the average of the other months.",
    month: (month, ctx) => {
      if (ctx.months.length < 6) return undefined;
      const spent = (of: string) => -ctx.books.filter((item) => item.kind === "expense").reduce((sum, item) => sum + signed(item.months.get(of) ?? []), 0);
      const others = ctx.months.filter((other) => other !== month).map(spent);
      const usual = others.reduce((sum, value) => sum + value, 0) / others.length;
      return usual > 5000 && spent(month) > usual * 2.5 ? [{ label: monthName(month), detail: `${rupees(spent(month))}, usually about ${rupees(Math.round(usual))}`, key: month, sign: String(Math.round(spent(month))) }] : [];
    },
  },
];

const ROOTS = new Set(["balance-sheet", "capital-account"]);
const kindOf = (ctx: Context, book?: CheckBook): GroupKind => (book ? ctx.kinds.get(book.id) ?? "other" : "other");

export const DEEP_CHECKS = RULES.map(({ id, label }) => ({ id, label }));

/** Runs every rule wherever it applies. `made` is how many times one was tried. */
export function deepChecks(
  accounts: CheckBook[],
  ledgers: CheckBook[],
  groups: GroupLike[],
  kindOfBook: (book: CheckBook) => GroupKind,
  toDate: (value: Row["date"]) => Date,
  until: Date
): { findings: Finding[]; made: number; books: number; groups: number; months: number } {
  const all = [...accounts, ...ledgers];
  const byId = new Map(all.map((book) => [book.id, book]));
  const books = all.map((book): Book => {
    const lines = book.transactions.map((row): Line => {
      const at = dayjs(toDate(row.date));
      const other = row.primaryBook === book.id ? row.secondaryBook : row.primaryBook;
      return { ...row, row, at, month: at.format("YYYY-MM"), text: row.particular?.trim() ?? "", other: other && other !== book.id ? byId.get(other) : undefined };
    });
    const months = new Map<string, Line[]>();
    lines.forEach((line) => months.set(line.month, [...(months.get(line.month) ?? []), line]));
    const isAccount = book.recordType === "account-book";
    return { book, kind: kindOfBook(book), lines, isAccount, months, sums: new Map(Array.from(months, ([month, rows]) => [month, signed(rows)])), isRegular: !isAccount && months.size >= 4 && lines.length <= months.size + 2 };
  });
  const children = new Map<string, GroupLike[]>();
  groups.forEach((group) => group.group && children.set(group.group, [...(children.get(group.group) ?? []), group]));
  const inGroup = new Map<string, Book[]>();
  books.forEach((item) => inGroup.set(item.book.group, [...(inGroup.get(item.book.group) ?? []), item]));
  const under = (id: string, seen = new Set<string>()): Book[] => {
    if (seen.has(id)) return [];
    seen.add(id);
    return [...(inGroup.get(id) ?? []), ...(children.get(id) ?? []).flatMap((child) => under(child.id, seen))];
  };

  // Months from the first entry to the last one, today at most.
  const used = books.flatMap((item) => Array.from(item.months.keys())).filter((month) => month <= dayjs(until).format("YYYY-MM")).sort();
  const months: string[] = [];
  for (let at = dayjs(used[0] + "-01"); used.length && at.format("YYYY-MM") <= used[used.length - 1] && months.length < 24; at = at.add(1, "month")) months.push(at.format("YYYY-MM"));

  const name = (id?: string | null) => (id ? byId.get(id)?.name ?? "?" : "");
  const ctx: Context = {
    books,
    kinds: new Map(books.map((item) => [item.book.id, item.kind])),
    groups,
    children,
    months,
    under: (id) => under(id),
    item: (line, detail) => ({
      label: `${line.at.format("DD-MM-YY")} · ${[name(line.primaryBook), name(line.secondaryBook)].filter(Boolean).join(" ↔ ")}`,
      detail,
      amount: line.amount,
      entry: line.row,
    }),
  };
  const ownGroups = groups.filter((group) => !ROOTS.has(group.id));

  let made = 0;
  const findings: Finding[] = [];
  RULES.forEach((rule) => {
    const results: Result[] =
      "bookMonth" in rule ? books.flatMap((item) => months.map((month) => rule.bookMonth(item, month, ctx))) : "book" in rule ? books.map((item) => rule.book(item, ctx)) : "group" in rule ? ownGroups.map((group) => rule.group(group, ctx)) : months.map((month) => rule.month(month, ctx));
    const tried = results.filter((result): result is CheckItem[] => !!result);
    made += tried.length;
    const seen = new Set<string>();
    // An entry is in two books; once is enough.
    const items = tried.flat().filter((item) => {
      const key = item.key ?? (item.entry as Row | undefined)?.id ?? item.bookId ?? item.label;
      return seen.size !== seen.add(key).size;
    });
    if (items.length) findings.push({ id: rule.id, level: rule.level ?? "info", title: rule.title, why: rule.why, items });
  });
  return { findings, made, books: books.length, groups: ownGroups.length, months: months.length };
}

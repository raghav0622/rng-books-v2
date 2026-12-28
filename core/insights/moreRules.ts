import dayjs, { Dayjs } from "dayjs";
import { RecurringEntry, dueDate, isDueIn, recurringVoucherId } from "../recurring/schedule";
import { parseIfsc } from "../utils/ifsc";
import { ageBalance } from "./ageing";
import {
  Book,
  CASH_EXPENSE_LIMIT,
  CASH_LOAN_LIMIT,
  CASH_RECEIPT_LIMIT,
  Context,
  Line,
  NO_NARRATION_ABOVE,
  ROOTS,
  Result,
  Rule,
  amountsIn,
  areTwo,
  bankOf,
  bookItem,
  dated,
  dayNumber,
  digitsMixed,
  groupBy,
  isBankLoan,
  isMoney,
  isOut,
  isSimple,
  isWallet,
  kindOf,
  monthName,
  nearlySame,
  plain,
  rupees,
  sameWords,
  signed,
  total,
  usualAmount,
  usualWhenFew,
  usualWhenHigh,
  words,
} from "./checkRule";
import type { Row } from "./checks";
import type { GroupKind } from "./classify";

const INTEREST = /interest|\bint\b|ब्याज/i;
const TDS = /\btds\b/i;
/** Fees a bank or an office takes, or of a home, not those paid to a person for work. */
const NOT_FEES_FOR_WORK = /\b(school|college|tuition|coaching|gym|club|doctor|hospital|society|bank|late|exam|registration|govt|government|filing|membership|demat|licen[cs]e|application|court|stamp|rto|toll|parking|card|annual|processing)\b/i;
const FEES_FOR_WORK = /\b(fees?|professional|consult\w*|legal|audit\w*|contract\w*|commission|brokerage|architect\w*|engineer\w*)\b/i;
const OWNED = /\b(mutual funds?|fixed deposits?|fd|ppf|nsc|nps|shares|demat|gold bonds?|sip|plot|land|flat)\b/i;
const NOT_OWNED = /survey|design|plan|\bmap|interior|visit|paint|clean|interest|charge|brokerage|gain|profit|loss|dividend|expens|\bexp\b|rent|repair|mainten|insurance|tax|income|fees?\b|fare|commission|loan/i;
const SPENDING = /\b(expenses?|salary|salaries|wages|petrol|diesel|electricity|grocer\w*|food|travel\w*|medical|bank charges|stationery|repairs?)\b/i;
const NOT_SPENDING = /deposit|advance|payable|receivable|outstanding|prepaid|refund|loan|imprest|\bdues?\b|card|fund|bank|a\/c|account/i;
// Built from text: the compiler target does not take the u flag in a literal.
const LETTER = new RegExp("\\p{L}", "u");
const SAYS_NOTHING = /^(?:x+|n\.?a\.?|n\/a|nil|misc(?:ellaneous)?\.?|others?|entry|payment|paid|received|cash|bank|transfer|trf|amount)$/i;
const TRIAL = /^(?:test(?:ing)?|demo|trial|dummy|sample|asdf\w*|qwerty\w*|abc+|xyz+|aaa+|xxx+)\s*\d*$/i;
const BANK_CHARGE = /\b(?:bank|sms|atm|debit card|neft|imps|rtgs|cheque ?book|folio) (?:charges?|chgs?)\b/i;
const BANK_INTEREST = /\b(?:interest|int\.?) (?:credit(?:ed)?|earned)\b|\b(?:sb|savings?|fd|rd) (?:interest|int)\b/i;
const SAID_DATE = /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/g;
const SPAN_WORDS = /\b(?:till|upto|up to|to|valid|matur\w*|expir\w*|period|from|due|renew\w*)\b/i;

const PARTIES: GroupKind[] = ["debtors", "creditors", "loans-given", "loans-taken", "taxes"];
const isIncomeOrExpense = ({ kind }: Book) => kind === "income" || kind === "expense";
const isExpense = ({ kind }: Book) => kind === "expense";
const isIncome = ({ kind }: Book) => kind === "income";
const isBank = ({ kind }: Book) => kind === "bank" || kind === "od";
const byDate = (a: Line, b: Line) => a.day - b.day;
const daysApart = (a: Dayjs, b: Dayjs) => Math.abs(dayNumber(a.toDate()) - dayNumber(b.toDate()));
const pairOf = (line: Row) => [line.primaryBook, line.secondaryBook].sort().join("|");
const rowsOf = (lines: Line[]) => lines.map((line) => line.row);
const drCr = (value: number, plusIs: "Dr" | "Cr") => `${rupees(value)} ${value >= 0 === (plusIs === "Dr") ? "Dr" : "Cr"}`;
const inCash = (ctx: Context, line: Line) => kindOf(ctx, line.other) === "cash";

/** The words of a narration, or of the book's own name: then the whole book is meant. */
const wordsOrName = (test: RegExp, applies: (book: Book, ctx: Context) => boolean, detail: string, when?: (line: Line) => boolean) =>
  (book: Book, ctx: Context): Result =>
    applies(book, ctx) && book.own.length && test.test(book.book.name) ? [bookItem(book, "The whole ledger, by its name")] : words(test, applies, detail, when)(book, ctx);

const chequeOf = (line: Line) => {
  const ref = line.reference?.trim() ?? "";
  if (/upi|neft|imps|rtgs|utr/i.test(ref)) return undefined;
  const number = /^\D{0,12}(\d{6})$/.exec(ref)?.[1] ?? /\b(?:cheque|chq)\b\.?\s*(?:no\.?|number|#)?\s*:?\s*(\d{3,6})\b/i.exec(`${ref} ; ${line.text}`)?.[1];
  return number ? Number(number) : undefined;
};

/** Accounts at the end of any month; + is Dr. */
const USUAL_SIDE: Partial<Record<GroupKind, 1 | -1>> = { fixed: 1, investments: 1, deposits: 1, debtors: 1, "loans-given": 1, creditors: -1, "loans-taken": -1 };

/**
 * A repeating entry counts as made when it was added from the list, or by hand
 * between the same two books: one that comes seldom also in the month beside it.
 */
const isPosted = (item: RecurringEntry, month: string, ctx: Context, ids: Set<string>) => {
  if (ids.has(recurringVoucherId(item.id, month))) return true;
  const months = ctx.books.find(({ book }) => book.id === item.primaryBook)?.months;
  return ((item.every ?? 1) > 1 ? [-1, 0, 1] : [0]).some((away) => months?.get(dayjs(`${month}-01`).add(away, "month").format("YYYY-MM"))?.some((line) => line.other?.id === item.secondaryBook));
};

export const MORE_RULES: Rule[] = [
  // The year as a whole.
  {
    id: "balance-sheet", label: "Balance Sheet agrees", level: "warn",
    title: "Balance Sheet does not agree", why: "What your books opened with has to equal the opening capital. Correct Opening capital on the Statements page, or an opening balance.",
    year: ({ books, facts }) => {
      if (facts.capital === undefined) return undefined;
      const opened = books.reduce((sum, item) => sum + (item.isAccount ? 1 : -1) * signed(item.lines.filter((line) => !isSimple(line))), 0);
      const off = opened - facts.capital;
      return Math.abs(off) >= 0.01 ? [{ label: `Off by ${rupees(off)}`, detail: `Opening capital is ${drCr(facts.capital, "Cr")}, the openings of your books come to ${drCr(opened, "Cr")}`, key: "capital", sign: String(Math.round(off * 100)) }] : [];
    },
  },
  {
    id: "pan", label: "PAN has the right form",
    title: "PAN does not look right", why: "A PAN is 5 letters, 4 digits and a letter. Its 4th letter tells whose it is: P a person, H an HUF, F a firm, C a company. It is printed on your reports; edit the company to correct it.",
    year: ({ facts: { pan } }) => (pan ? (/^[A-Z]{3}[ABCEFGHJKLPT][A-Z]\d{4}[A-Z]$/i.test(pan.trim()) ? [] : [{ label: pan, key: "pan", sign: pan }]) : undefined),
  },
  {
    id: "date-swapped", label: "No day and month swapped",
    title: "Day and month swapped?", why: "The same amount in the same two books, once on 5 June and once on 6 May. An Excel file read the other way round does this.",
    year: (ctx) =>
      Array.from(groupBy(ctx.entries.filter((line) => line.amount >= 100), (line) => `${line.amount}|${pairOf(line)}`).values()).flatMap((lines) => {
        // More than two is a payment that comes again and again.
        if (lines.length !== 2) return [];
        const [a, b] = lines;
        const swapped = a.at.year() === b.at.year() && a.at.date() !== b.at.date() && a.at.date() === b.at.month() + 1 && b.at.date() === a.at.month() + 1;
        return swapped ? [{ ...ctx.item(b, `Also on ${dated(a.at)}`), entries: rowsOf(lines) }] : [];
      }),
  },
  {
    id: "day-twice", label: "No day entered twice",
    title: "The same entries on two days", why: "All the entries of one day are there again on another day. Maybe a statement or an Excel file was entered twice.",
    year: (ctx) => {
      const days = Array.from(groupBy(ctx.entries, (line) => dated(line.at)).values()).filter((lines) => lines.length >= 3);
      const alike = groupBy(days, (lines) => lines.map((line) => `${line.amount}|${pairOf(line)}`).sort().join("+"));
      // Milk, tea and bus every day, or the same salaries every month, are no mistake.
      return Array.from(alike.values()).flatMap(([before, lines, ...more]) =>
        lines && !more.length && lines[0].day - before[0].day <= 20 ? [{ label: dated(lines[0].at), detail: `The same ${lines.length} entries as on ${dated(before[0].at)}`, amount: total(lines), key: dated(lines[0].at), sign: `${lines.length}|${total(lines)}`, entries: rowsOf(lines) }] : []
      );
    },
  },
  {
    id: "bill-twice", label: "No bill kept on two entries",
    title: "Same bill on two entries", why: "One bill is one expense. Maybe it was entered twice.",
    year: (ctx) => {
      const withBills = ctx.entries.flatMap((line) => (line.bills ?? []).map((bill) => ({ line, bill: bill as { name?: string; size?: number } }))).filter(({ bill }) => bill.name && bill.size);
      if (!withBills.length) return undefined;
      return Array.from(groupBy(withBills, ({ bill }) => `${bill.name}|${bill.size}`).values()).flatMap((same) => {
        const lines = Array.from(new Set(same.map(({ line }) => line)));
        return lines.length > 1 ? [{ ...ctx.item(lines[1], same[0].bill.name!), entries: rowsOf(lines) }] : [];
      });
    },
  },
  {
    id: "number-twice", label: "No bank number twice in narrations",
    title: "Same UPI or bank number in two narrations", why: "The bank gives every payment a number of its own. Maybe this one was entered twice.",
    year: (ctx) => {
      const numbered = ctx.entries.flatMap((line) =>
        // 12 digits is a UPI number, unless it is a mobile with 91 before it; letters and digits an NEFT or RTGS one.
        Array.from(new Set(line.text.replace(/\b(?:a\/c|ac|acct|account)\b\W*(?:no\W*)?\d+/gi, "").match(/\b(?!91[6-9])\d{12}\b|\b[A-Z]{4}[A-Z]?\d{11,17}\b/g) ?? [])).map((number) => ({ line, number }))
      );
      if (!numbered.length) return undefined;
      return Array.from(groupBy(numbered, ({ number }) => number).values()).flatMap((same) => {
        const lines = same.map(({ line }) => line);
        const [first, last] = [lines[0], lines[lines.length - 1]];
        // A customer number comes again every month; the very same day, amount and books have a check of their own.
        if (!areTwo(lines) || daysApart(first.at, last.at) > 10 || (first.day === last.day && first.amount === last.amount && pairOf(first) === pairOf(last))) return [];
        return [{ ...ctx.item(last, `No. ${same[0].number}`), entries: rowsOf(lines) }];
      });
    },
  },
  {
    id: "recurring-book", label: "Repeating entries have their books",
    title: "Repeating entry without its book", why: "One of its books is not in this year, so it cannot be added. Open Repeating entries on the Entries page and pick the book again.",
    year: ({ books, facts: { recurring, running } }) => {
      if (!running || !recurring?.length) return undefined;
      const here = new Set(books.map(({ book }) => book.id));
      const booksOf = (item: RecurringEntry) => [item.primaryBook, item.secondaryBook, ...(item.parts ?? []).map((part) => part.book)];
      return recurring.filter((item) => !booksOf(item).every((id) => here.has(id))).map((item) => ({ label: item.particular || "No narration", amount: item.amount, key: item.id }));
    },
  },
  {
    id: "recurring-missed", label: "Repeating entries added in time",
    title: "Repeating entry not added", why: "It is in your list of repeating entries, but these months have none. Add it from Repeating entries on the Entries page.",
    month: (month, ctx) => {
      const { recurring, running, ids } = ctx.facts;
      if (!recurring?.length || !ids) return undefined;
      const all = new Set(ids);
      const name = (id: string) => ctx.books.find(({ book }) => book.id === id)?.book.name;
      const asked = recurring.flatMap((item) => {
        if (!name(item.primaryBook) || !name(item.secondaryBook)) return [];
        const due = ctx.months.filter((of) => isDueIn(item, of) && !dayjs(dueDate(of, item.day)).add(3, "day").isAfter(ctx.until, "day"));
        const first = due.find((of) => all.has(recurringVoucherId(item.id, of)));
        // Never added from the list yet: only the last month is asked for, and only in the running year.
        const expected = first ? due.filter((of) => of >= first) : running ? due.slice(-1) : [];
        return expected.includes(month) ? [{ item, missed: expected.filter((of) => !isPosted(item, of, ctx, all)) }] : [];
      });
      if (!asked.length) return undefined;
      return asked
        .filter(({ missed }) => missed.includes(month))
        .map(({ item, missed }) => ({ label: item.particular || `${name(item.primaryBook)} ↔ ${name(item.secondaryBook)}`, detail: `Not added for ${missed.map(monthName).join(", ")}`, amount: item.amount, key: item.id, sign: missed.join("|") }));
    },
  },

  // Every book: its place, name and details.
  {
    id: "group-gone", label: "The group of every book exists", level: "warn",
    title: "Group of a book is gone", why: "The book shows in no statement, so the Balance Sheet will not agree. Edit the book and pick a group.",
    book: (book, ctx) => (book.book.group && !ctx.groups.some((group) => group.id === book.book.group) ? [bookItem(book)] : []),
  },
  {
    id: "name-alike", label: "No two names with the same words",
    title: "Two names with the same words", why: "Maybe one book made twice, so its entries are in two places. If so, merge them.",
    book: (book, ctx) => {
      const key = sameWords(book.book.name);
      if (key.length < 4) return undefined;
      const letters = (name: string) => name.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, "");
      return ctx.books
        .filter((other) => other.book.id > book.book.id && other.kind === book.kind && other.isAccount === book.isAccount && sameWords(other.book.name) === key)
        // These two have checks of their own.
        .filter((other) => letters(other.book.name) !== letters(book.book.name) && !nearlySame(plain(other.book.name), plain(book.book.name)))
        .map((other) => bookItem(book, `and ${other.book.name}`, { key: `${book.book.id}|${other.book.id}` }));
    },
  },
  {
    id: "bank-details", label: "Account number and IFSC of every bank",
    title: "Bank without its account number or IFSC", why: "The income tax return asks for both, for every bank account you have. Edit the account to add them.",
    book: (book) => {
      if (!isBank(book) || !book.own.length || isWallet(book.book.name)) return undefined;
      const number = book.book.accountNumber?.trim() ?? "";
      const missing = [number ? "" : "account number", book.book.ifscCode?.trim() ? "" : "IFSC"].filter(Boolean);
      if (missing.length) return [bookItem(book, `No ${missing.join(", no ")}`)];
      // Only the last digits, or XXXX before them, is written so on purpose.
      const digits = number.replace(/\D/g, "").length;
      return digits > 6 && !/[x*]/i.test(number) && (digits < 9 || digits > 18) ? [bookItem(book, `Account number has ${digits} digits; they have 9 to 18`)] : [];
    },
  },
  {
    id: "ifsc-bank", label: "IFSC is of the same bank",
    title: "IFSC is of another bank", why: "The first four letters of an IFSC are the bank. Either the name or the IFSC is wrong.",
    book: (book) => {
      const code = parseIfsc(book.book.ifscCode);
      const named = bankOf(book.book.name);
      if (!code?.valid || !named) return undefined;
      return code.bankCode === named ? [] : [bookItem(book, `${code.code}${code.bank ? ` is ${code.bank}` : ""}`)];
    },
  },
  {
    id: "ledger-owned", label: "No savings or property kept as an expense",
    title: "Savings or property kept as an expense", why: "This money is still yours, but an expense counts it as spent. Convert the ledger to an account, in Investments or Fixed Assets.",
    book: (book) => (isExpense(book) && book.own.length ? (OWNED.test(book.book.name) && !NOT_OWNED.test(book.book.name) ? [bookItem(book)] : []) : undefined),
  },
  {
    id: "account-spent", label: "No expense kept as an account",
    title: "Expense kept as an account", why: "Accounts go to the Balance Sheet, so this cost never comes off your income. Convert the account to a ledger, in an expense group.",
    // "Gupta Medical Store" among the creditors is a shop.
    book: (book) => (book.isAccount && !isMoney(book.kind) && !PARTIES.includes(book.kind) && book.own.length ? (SPENDING.test(book.book.name) && !NOT_SPENDING.test(book.book.name) ? [bookItem(book)] : []) : undefined),
  },

  // Every book: its amounts, numbers and narrations.
  {
    id: "decimals", label: "No amount with part of a paisa",
    title: "Amount with more than two decimals", why: "It comes from an Excel formula, and leaves the totals off by a paisa. Open the entry and type the amount again.",
    book: (book, ctx) => (book.lines.length ? book.lines.filter((line) => Math.abs(line.amount * 100 - Math.round(line.amount * 100)) > 0.0001).map((line) => ctx.item(line, String(line.amount))) : undefined),
  },
  {
    id: "amount-digits", label: "Digits agree with the narration",
    title: "Digits mixed up", why: "The narration has the same digits as the amount, in another order. One of the two is a typing mistake.",
    book: (book, ctx) => {
      if (!book.own.length) return undefined;
      return book.own.flatMap((line) => {
        const said = amountsIn(line.text).filter((number) => number >= 1000);
        // Ten times or a tenth has a check of its own.
        const mixed = said.includes(line.amount) ? undefined : said.find((number) => digitsMixed(number, line.amount) && String(Math.round(number)).length === String(Math.round(line.amount)).length);
        return mixed ? [ctx.item(line, line.text)] : [];
      });
    },
  },
  {
    id: "usual-digits", label: "No slip in an amount that repeats",
    title: "Almost the usual amount", why: "This book has one amount again and again, and this is the same digits mixed up, or a zero more or less.",
    book: (book, ctx) => {
      if (isMoney(book.kind) || book.own.length < 5) return undefined;
      const [usual, times] = usualAmount(book.own);
      const odd = book.own.filter((line) => line.amount !== usual);
      if (times < book.own.length * 0.6 || (book.isRegular && odd.length === 1)) return undefined;
      // Ten times the usual has a check of its own.
      return odd.filter((line) => digitsMixed(line.amount, usual) && line.amount < Math.max(5000, usual * 10)).map((line) => ctx.item(line, `Usually ${rupees(usual)} in ${book.book.name}`));
    },
  },
  {
    id: "amount-reference", label: "No cheque or UPI number as the amount",
    title: "Amount is the same as the reference", why: "The cheque or UPI number was typed in place of the amount.",
    book: (book, ctx) => {
      const lines = book.own.filter((line) => (line.reference ?? "").replace(/\D/g, "").length >= 5);
      return lines.length ? lines.filter((line) => Number(line.reference!.replace(/\D/g, "")) === line.amount).map((line) => ctx.item(line, `Ref ${line.reference}`)) : undefined;
    },
  },
  {
    id: "reference-length", label: "UPI and cheque numbers are complete",
    title: "UPI or cheque number not complete", why: "A UPI number has 12 digits and a cheque number 6. With a digit missing it cannot be matched with the bank.",
    book: (book, ctx) => {
      const lines = book.own.filter((line) => line.reference?.trim() && /\b(upi|cheque|chq)\b/i.test(`${line.reference} ${line.text}`));
      if (!lines.length) return undefined;
      return lines.flatMap((line) => {
        const number = (line.reference!.match(/\d+/g) ?? []).sort((a, b) => b.length - a.length)[0] ?? "";
        const isCheque = /\b(cheque|chq)\b/i.test(/^\s*\d+\s*$/.test(line.reference!) ? line.text : line.reference!);
        // Ten digits from 6 to 9 are a mobile number, and with @ it is a UPI ID.
        const isUpi = /\bupi\b/i.test(line.reference!) && !line.reference!.includes("@") && !/^[6-9]\d{9}$/.test(number);
        const bad = isCheque ? number.length > 6 && number.length < 12 : isUpi && number.length >= 9 && number.length <= 14 && number.length !== 12;
        return bad ? [ctx.item(line, `Ref ${line.reference} has ${number.length} digits`)] : [];
      });
    },
  },
  {
    id: "cheque-gap", label: "No cheque number missing in between",
    title: "Cheque numbers missing in between", why: "The cheques before and after are entered. This one was cancelled, or its payment was forgotten.",
    book: (book) => {
      if (!isBank(book)) return undefined;
      const used = Array.from(new Set(book.own.filter(isOut).map(chequeOf).filter((number): number is number => !!number))).sort((a, b) => a - b);
      if (used.length < 4) return undefined;
      const missing = used.slice(1).flatMap((number, index) => (number - used[index] <= 4 ? Array.from({ length: number - used[index] - 1 }, (_, step) => used[index] + step + 1) : []));
      return missing.length ? [bookItem(book, `No. ${missing.map((number) => String(number).padStart(6, "0")).join(", ")}`)] : [];
    },
  },
  {
    id: "date-said", label: "Date in the narration is near",
    title: "Narration has a date far away", why: "The date written in the narration is over three months from the entry. One of the two may be a typing mistake, or the bill is of another year.",
    book: (book, ctx) => {
      if (!book.own.length) return undefined;
      return book.own.flatMap((line) => {
        const said = Array.from(line.text.matchAll(SAID_DATE));
        if (said.length !== 1 || SPAN_WORDS.test(line.text)) return [];
        const [day, month, year] = said[0].slice(1).map(Number);
        const at = dayjs(new Date(year < 100 ? 2000 + year : year, month - 1, day));
        return month <= 12 && day <= 31 && daysApart(at, line.at) > 92 ? [ctx.item(line, line.text)] : [];
      });
    },
  },
  {
    id: "narration-poor", label: "Narrations say what it was for",
    title: "Narration says nothing", why: "“Payment” or “misc” will not tell anyone later what this was for.",
    // Between two accounts, "Received" and the name of the other one say it all.
    book: (book, ctx) => (!book.isAccount && book.own.length ? book.own.filter((line) => line.text && line.amount > NO_NARRATION_ABOVE && (!LETTER.test(line.text) || SAYS_NOTHING.test(line.text))).map((line) => ctx.item(line, line.text)) : undefined),
  },
  {
    id: "trial", label: "No trial entries or books left",
    title: "Trial entry or book", why: "It looks like something made to try the app out. Delete it if it is not real.",
    book: (book, ctx) => {
      if (TRIAL.test(book.book.name.trim())) return [bookItem(book)];
      // A blood test is a real one.
      const isReal = (line: Line) => /medic|doctor|lab|hospital|health|school|exam/i.test(`${book.book.name} ${line.other?.name}`);
      return book.own.filter((line) => TRIAL.test(line.text) && !isReal(line)).map((line) => ctx.item(line, line.text));
    },
  },

  // Every book: what comes every month.
  {
    id: "stopped", label: "Nothing regular has stopped",
    title: "Came every month, now nothing", why: "Like rent, EMI, SIP or salary: there every month until now, while your other books go on. Maybe it is not yet entered.",
    book: (book, ctx) => {
      if (!book.isRegular) return undefined;
      const last = [...book.own].sort(byDate).slice(-4);
      if (!last.every((line, index) => !index || (line.day - last[index - 1].day >= 20 && line.day - last[index - 1].day <= 45))) return undefined;
      const latest = last[last.length - 1];
      // Up to where the books are entered, not up to today.
      return ctx.lastDay - latest.day > 45 ? [bookItem(book, `Last on ${dated(latest.at)}`, { amount: latest.amount })] : [];
    },
  },
  {
    id: "instalment", label: "No instalment missed in between",
    title: "An instalment missed?", why: "The same amount every month, like SIP, RD or EMI, but not in this one.",
    book: (book, ctx) => {
      // Ledgers have a check of their own for this.
      if (!book.isAccount || !book.isRegular || usualAmount(book.own)[1] < Math.max(4, book.own.length * 0.75)) return undefined;
      const used = Array.from(book.months.keys()).sort();
      const gaps = ctx.months.filter((month) => month > used[0] && month < used[used.length - 1] && !book.months.has(month));
      return gaps.length && gaps.length <= 2 ? [bookItem(book, `Nothing in ${gaps.map(monthName).join(", ")}`)] : [];
    },
  },
  {
    id: "usual-bank", label: "Regular entries from the usual bank",
    title: "From another bank or cash this time", why: "Every other month it is from the same one. Maybe the wrong one was picked.",
    book: (book, ctx) => {
      if (book.isAccount || !book.isRegular || book.own.length < 5) return undefined;
      const from = Array.from(groupBy(book.own.filter((line) => isMoney(kindOf(ctx, line.other))), (line) => line.other!.id).values()).sort((a, b) => b.length - a.length);
      return from.length === 2 && from[1].length === 1 && from[0].length >= 4 ? [ctx.item(from[1][0], `Always ${from[0][0].other!.name} in ${book.book.name}`)] : [];
    },
  },
  {
    id: "interest-gap", label: "Bank interest in every quarter",
    title: "Bank interest missing for a time", why: "This bank gives interest every quarter, but there is none here for over four months.",
    book: (book) => {
      if (book.kind !== "bank") return undefined;
      const got = book.own.filter((line) => !isOut(line) && (INTEREST.test(line.text) || INTEREST.test(line.other?.name ?? ""))).sort(byDate);
      // Some banks give it once in six months or a year.
      if (!got.some((line, index) => index > 0 && line.day - got[index - 1].day <= 100)) return undefined;
      const all = [...book.lines].sort(byDate);
      const marks = [all[0].at, ...got.map((line) => line.at), all[all.length - 1].at];
      const at = marks.findIndex((mark, index) => index > 0 && daysApart(mark, marks[index - 1]) > 125);
      return at > 0 ? [bookItem(book, `None from ${dated(marks[at - 1])} to ${dated(marks[at])}`)] : [];
    },
  },

  // Cash and bank.
  {
    id: "cash-hundreds", label: "Cash from a bank in hundreds",
    title: "Odd amount of cash from a bank", why: "An ATM gives only hundreds. Maybe the amount is a typing mistake, or bank charges are in it.",
    book: (book, ctx) => (isBank(book) ? book.own.filter((line) => isOut(line) && inCash(ctx, line) && line.amount % 100 !== 0).map((line) => ctx.item(line, line.text)) : undefined),
  },
  {
    id: "bank-words-side", label: "Bank charges out, interest in",
    title: "Bank charges or interest the wrong way", why: "Charges are money out, and interest from the bank is money in. CR and DR may be swapped.",
    book: (book, ctx) => {
      if (book.kind !== "bank") return undefined;
      return book.own
        .filter((line) => (isOut(line) ? BANK_INTEREST.test(line.text) && !/\b(tds|tax|loan|od|paid)\b/i.test(line.text) : BANK_CHARGE.test(line.text) && !/refund|revers|cashback|waive/i.test(line.text)))
        .map((line) => ctx.item(line, `"${line.text}" is money ${isOut(line) ? "out" : "in"}`));
    },
  },
  {
    id: "cash-asset", label: "No asset bought in cash above ₹10,000", level: "warn",
    title: "Asset bought in cash above ₹10,000", why: "Cash above ₹10,000 paid to one person in a day does not count in the cost of the asset, so it gets no depreciation. Pay by bank or UPI.",
    book: (book, ctx) => (book.kind === "fixed" ? book.own.filter((line) => !isOut(line) && inCash(ctx, line) && line.amount > CASH_EXPENSE_LIMIT).map((line) => ctx.item(line, line.text)) : undefined),
  },
  {
    id: "cash-loan-parts", label: "No cash on a loan above ₹20,000", level: "warn",
    title: "Cash taken or repaid on a loan above ₹20,000", why: "The limit of ₹20,000 counts the whole loan still unpaid, not only this payment, and the penalty can equal the amount. A loan from a bank is exempt; for others ask your CA.",
    book: (book, ctx) => {
      if (book.kind !== "loans-taken" || isBankLoan(book.book.name)) return undefined;
      let owed = 0;
      let most = 0;
      const inParts = book.lines.filter((line) => {
        const before = owed;
        // Dr here is money taken, which adds to what is owed.
        owed += isOut(line) ? line.amount : -line.amount;
        const loan = isOut(line) ? owed : before;
        // A single one of ₹20,000 or more has a check of its own.
        if (!isSimple(line) || !inCash(ctx, line) || line.amount >= CASH_LOAN_LIMIT || loan < CASH_LOAN_LIMIT) return false;
        most = Math.max(most, loan);
        return true;
      });
      if (!inParts.length) return [];
      const detail = `${inParts.length} in cash while up to ${rupees(most)} was owed`;
      return [inParts.length === 1 ? ctx.item(inParts[0], detail) : bookItem(book, detail, { amount: total(inParts), entries: rowsOf(inParts) })];
    },
  },
  {
    id: "cash-receipt-parts", label: "No ₹2 lakh of cash in parts on one day", level: "warn",
    title: "₹2 lakh or more received in cash in parts", why: "All the cash from one person in a day is counted together, and a penalty equal to the amount can apply.",
    book: (book, ctx) => {
      if (isMoney(book.kind)) return undefined;
      const into = book.own.filter((line) => inCash(ctx, line) && isOut(line) === book.isAccount);
      if (!into.length) return undefined;
      return Array.from(groupBy(into, (line) => dated(line.at)))
        .filter(([, lines]) => lines.length > 1 && total(lines) >= CASH_RECEIPT_LIMIT && lines.every((line) => line.amount < CASH_RECEIPT_LIMIT))
        .map(([day, lines]) => bookItem(book, `${lines.length} times on ${dated(lines[0].at)}`, { amount: total(lines), key: `${book.book.id}|${day}`, entries: rowsOf(lines) }));
    },
  },
  {
    id: "bill-45", label: "Suppliers paid within 45 days",
    title: "Supplier's bill unpaid for over 45 days", why: "If the supplier is a registered micro or small unit, the cost counts in your tax only when it is paid. The limit is 15 days, or up to 45 if you agreed so in writing.",
    book: (book, ctx) => {
      if (book.kind !== "creditors" || !book.lines.length) return undefined;
      const { balance, oldest, oldestDays } = ageBalance(book.lines, ctx.until.toDate());
      const lastDays = Math.min(...book.lines.map((line) => daysApart(line.at, ctx.until)));
      // Nothing moved for six months has a check of its own.
      return balance <= -1000 && oldest && oldestDays > 45 && lastDays < 180 ? [bookItem(book, `Oldest is of ${dated(dayjs(oldest))}`, { amount: balance })] : [];
    },
  },
  {
    id: "tds-fees", label: "TDS looked at on fees and contracts",
    title: "Fees or contract above the TDS limit", why: "Tax (TDS) is cut when one person gets fees above ₹50,000, or contract work above ₹1 lakh, in a year. A person whose own receipts last year were up to ₹50 lakh in a profession, or ₹1 crore in a business, need not. Ask your CA.",
    book: (book, ctx) => {
      const { name } = book.book;
      if (!isExpense(book) || !book.own.length || !FEES_FOR_WORK.test(name) || NOT_FEES_FOR_WORK.test(name)) return undefined;
      const spent = -signed(book.own);
      const cut = book.own.some((line) => TDS.test(`${line.text} ${line.other?.name ?? ""}`) || kindOf(ctx, line.other) === "taxes");
      return !cut && spent > (/contract/i.test(name) ? 100000 : 50000) ? [bookItem(book, "No TDS seen", { amount: spent })] : [];
    },
  },
  {
    id: "misc-high", label: "Little in miscellaneous",
    title: "Too much in miscellaneous", why: "It is more than a fifth of all your expenses, and an auditor will ask what is in it. Give the bigger ones a ledger of their own.",
    book: (book, ctx) => {
      if (!isExpense(book) || !book.own.length || !/\b(misc\w*|sundry|others?|general exp\w*)\b/i.test(book.book.name)) return undefined;
      const spent = -signed(book.own);
      const all = ctx.books.filter(isExpense).reduce((sum, item) => sum - signed(item.own), 0);
      return spent > 20000 && spent * 5 > all ? [bookItem(book, `${Math.round((spent / all) * 100)}% of all expenses`, { amount: spent })] : [];
    },
  },

  // Incomes and expenses that are neither.
  { id: "emi-expense", label: "Only the interest of an EMI as expense", title: "Whole EMI put as an expense", why: "Only the interest in an EMI is a cost. The rest repays the loan and goes to the loan's account.", book: wordsOrName(/\bemi\b/i, (book) => isExpense(book) && !INTEREST.test(book.book.name), "is an expense", (line) => isOut(line) && !INTEREST.test(line.text)) },
  { id: "deposit-expense", label: "Deposits given not an expense", title: "Deposit put as an expense", why: "A deposit comes back one day, so it is still yours. It goes in a Deposits account.", book: wordsOrName(/\b(security deposit|caution money|refundable|earnest money|emd|rent deposit)\b/i, isExpense, "is an expense", (line) => isOut(line) && !/non.?refundable/i.test(line.text)) },
  { id: "tax-expense", label: "GST and TDS paid not an expense", title: "GST or TDS put as an expense", why: "Tax taken from others and passed on is not your cost. It goes in Duties & Taxes.", book: words(/\b(gst|tds|tcs) (challan|deposit(ed)?|paid|payment)\b|\b(challan|payment|deposit|paid) (of |for )?(gst|tds|tcs)\b/i, isExpense, "is an expense", (line) => !/interest|late|penalty|return|filing|fees?|consult/i.test(line.text)) },
  { id: "card-bill", label: "Card bill not entered as an expense", title: "Card bill put as an expense", why: "If the things bought on the card are entered too, they are counted twice. Keep the card as an account, and its bill as money paid to it.", book: words(/\b(credit card|cc) (bill|payment|dues)\b/i, isExpense, "is an expense", isOut) },
  { id: "own-insurance", label: "Own insurance not in business", title: "Own insurance among expenses", why: "Your own life, health or accident cover is not a cost of the business. Put it in Drawings; it may still save you tax.", book: wordsOrName(/\b(mediclaim|health insurance|life insurance|term (plan|insurance)|pmjj?by|pmsb?y|accident(al)? insurance)\b/i, (book, ctx) => isExpense(book) && ctx.isBusiness, "is an expense", (line) => !/staff|employee|worker|labour/i.test(line.text)) },
  { id: "donation", label: "Donations not in business", title: "Donation among expenses", why: "A donation is not a cost of the business. Put it in Drawings and keep the receipt: some save tax, but not those above ₹2,000 in cash.", book: wordsOrName(/\b(donations?|chanda|charity|daan)\b/i, (book, ctx) => isExpense(book) && ctx.isBusiness, "is an expense") },
  { id: "business-drawings", label: "No business expense in Drawings", title: "Maybe a business expense in Drawings", why: "In Drawings it does not bring your profit, and so your tax, down. Move it if it was for work.", book: words(/\b(office|staff|client|site visit|plotter|letterheads?|visiting cards?)\b/i, (book, ctx) => book.kind === "drawings" && ctx.isBusiness, "is in Drawings", (line) => isOut(line) && !/(post|passport|rto|tax|electricity) office|school/i.test(line.text)) },
  { id: "own-money", label: "Own money not income or expense", title: "Your own money as income or expense", why: "Moving money between your own accounts, or bringing in capital, is neither. Link the entry with the other account.", book: words(/\b(self transfer|transfer(red)? to self|own (account|a\/c|funds?|money)|capital (introduced|brought in|added)|internal transfer|contra)\b/i, isIncomeOrExpense, "is income or expense", (line) => !/\b(paid|charges?|fees?)\b/i.test(line.text)) },
  { id: "loan-income", label: "No loan taken as income", title: "Loan taken put as income", why: "It has to be paid back, so it is not income. It goes in a loan account.", book: words(/\b(loan|udhaar|udhar) (received|taken|recd|credit(ed)?|from)\b|\b(received|taken|recd) (as )?(a )?(loan|udhaar|udhar)\b/i, isIncome, "is income", (line) => !isOut(line) && !INTEREST.test(line.text) && !/valuation|estimate|report|fees?|file|case/i.test(line.text)) },
  { id: "maturity-income", label: "Own savings coming back not income", title: "Own savings put as income", why: "Only the gain is income. What you had put in goes back to the account of the investment.", book: words(/\b(redemption|redeemed|maturity|matured|fd (closed|closure|broken))\b/i, isIncome, "is income", (line) => !isOut(line) && !/interest|gain|profit/i.test(line.text)) },
  { id: "tax-refund", label: "Income tax refund not income", title: "Income tax refund put as income", why: "Your own tax coming back is not income. Only the interest paid with it is.", book: words(/\b(income ?tax|it|itr|tds) refund\b|\brefund (of|from) (income ?tax|it dept|itr|tds)\b/i, isIncome, "is income", (line) => !INTEREST.test(line.text)) },

  // Every book in every month.
  {
    id: "month-wrong-side", label: "Balances on their side at every month end",
    title: "On the unusual side at a month end", why: "It is right again later, but here more was paid or received than was due. A bill may be entered late, or dated wrong. Fine for an advance.",
    bookMonth: (book, month) => {
      const usual = book.isAccount ? USUAL_SIDE[book.kind] : undefined;
      if (!usual || !book.lines.some((line) => line.month <= month)) return undefined;
      const closing = signed(book.lines.filter((line) => line.month <= month));
      // The balance as it is now has a check of its own. One line for each book is enough: the first month.
      return closing * usual < -100 && book.book.balance * usual >= -0.5 ? [bookItem(book, `${drCr(closing, "Dr")} at the end of ${monthName(month)}`)] : [];
    },
  },
  {
    id: "bank-half", label: "Every bank entered for the whole month",
    title: "Only half a month of a bank entered", why: "Far fewer entries than in other months, and all in one half of this month. Maybe a page of the statement was left out.",
    bookMonth: (book, month, ctx) => {
      const lines = book.months.get(month);
      const used = Array.from(book.months.keys()).sort();
      // An account can open or close in the middle of its first and last month.
      if (!isBank(book) || !lines || used.length < 4 || month === used[0] || month === used[used.length - 1] || !ctx.isOver(month)) return undefined;
      const usual = (book.own.length - lines.length) / (used.length - 1);
      if (usual < 8) return undefined;
      const days = lines.map((line) => line.at.date());
      const [first, last] = [Math.min(...days), Math.max(...days)];
      if (lines.length > usual * 0.7 || (last > 16 && first < 15)) return [];
      return [bookItem(book, `Nothing ${last <= 16 ? "after" : "before"} ${last <= 16 ? last : first} ${monthName(month)}: ${lines.length} entries, usually about ${Math.round(usual)}`, { key: `${book.book.id}|${month}` })];
    },
  },
  {
    id: "month-one-day", label: "Entries on their real dates",
    title: "A whole month on one date", why: "All the entries of the month have the same date. With the real dates the balance of each day is right too.",
    bookMonth: (book, month) => {
      const lines = book.months.get(month);
      if (!isMoney(book.kind) || !lines || lines.length < 8) return undefined;
      return new Set(lines.map((line) => line.at.date())).size === 1 ? [bookItem(book, `${lines.length} entries, all on ${dated(lines[0].at)}`, { key: `${book.book.id}|${month}` })] : [];
    },
  },
  {
    id: "just-under", label: "Cash not kept just under the limit",
    title: "Many cash payments just under ₹10,000", why: "Three or more in a month, each just within the limit for cash. An auditor may take them as one payment in parts. Fine if these went to different people.",
    bookMonth: (book, month, ctx) => {
      const lines = isExpense(book) ? book.months.get(month)?.filter((line) => isOut(line) && inCash(ctx, line)) : undefined;
      if (!lines?.length) return undefined;
      const close = lines.filter((line) => line.amount >= 9000 && line.amount <= CASH_EXPENSE_LIMIT);
      return close.length >= 3 ? [bookItem(book, `${close.length} in ${monthName(month)}`, { amount: total(close), key: `${book.book.id}|${month}`, entries: rowsOf(close) })] : [];
    },
  },
  {
    id: "rent-tds", label: "TDS looked at on high rent",
    title: "Rent above ₹50,000 a month", why: "Tax (TDS) has to be cut from rent this high, even by a person with small receipts, and none is seen here. Ask your CA.",
    bookMonth: (book, month) => {
      if (!isExpense(book) || !/\brent\b/i.test(book.book.name) || !book.months.has(month)) return undefined;
      const paid = -(book.sums.get(month) ?? 0);
      return paid > 50000 && !book.own.some((line) => TDS.test(`${line.text} ${line.other?.name ?? ""}`)) ? [bookItem(book, `${rupees(paid)} in ${monthName(month)}`, { sign: "" })] : [];
    },
  },

  // Every group, and every group in every month.
  {
    id: "group-alike", label: "No two groups almost the same",
    title: "Two groups with almost the same name", why: "Keep one of them, or give clearer names.",
    group: (group, ctx) =>
      ctx.groups
        .filter((other) => other.id > group.id && other.type === group.type && plain(other.name) !== plain(group.name))
        .filter((other) => (group.name.length > 5 && nearlySame(plain(group.name), plain(other.name))) || (sameWords(group.name).length > 3 && sameWords(group.name) === sameWords(other.name)))
        .map((other) => ({ label: group.name, detail: `and ${other.name}`, key: `${group.id}|${other.id}` })),
  },
  {
    id: "group-total", label: "Every group total is the sum of its books", level: "warn",
    title: "Group total is not the sum of its books", why: "The statement shows another total than its books add up to. Edit the group and pick the group it is under again.",
    group: (group, ctx) => {
      if (group.balance === undefined) return undefined;
      const type = new Map(ctx.groups.map((item) => [item.id, item.type]));
      const sum = ctx.under(group.id).filter((item) => item.isAccount === (type.get(item.book.group) === "Account")).reduce((value, item) => value + item.book.balance, 0);
      return Math.abs(sum - group.balance) >= 0.01 ? [{ label: group.name, detail: `Shows ${rupees(group.balance)}, its books are ${rupees(sum)}`, key: group.id, sign: String(Math.round(sum * 100)) }] : [];
    },
  },
  {
    id: "group-month-none", label: "No month missing in a group",
    title: "Nothing in a group for a month", why: "All the other months have entries here. Maybe this part of the month was not entered.",
    groupMonth: (group, month, ctx) => {
      const gaps = groupGaps(group.id, ctx);
      if (!gaps || !ctx.isOver(month) || month < gaps.first) return undefined;
      // The highest group it is true of is enough.
      const above = group.group ? groupGaps(group.group, ctx) : undefined;
      return gaps.months.includes(month) && !above?.months.includes(month) ? [{ label: group.name, detail: `Nothing in ${monthName(month)}`, key: `${group.id}|${month}` }] : [];
    },
  },
  {
    id: "group-month-few", label: "No group with a month half entered",
    title: "Very few entries in a group for a month", why: "Much less than its other months. Maybe a part of the month was not entered.",
    groupMonth: (group, month, ctx) => {
      const few = (id: string) => {
        const { counts } = ctx.groupSums(id);
        return counts.has(month) ? usualWhenFew(new Map(Array.from(counts).filter(([of]) => ctx.isOver(of))), month, 12) : undefined;
      };
      const { counts } = ctx.groupSums(group.id);
      if (ctx.under(group.id).length < 2 || counts.size < 5 || !counts.has(month) || !ctx.isOver(month)) return undefined;
      const usual = few(group.id);
      // Not again when the whole month, or the group above, is as empty.
      if (usual === undefined || usualWhenFew(ctx.monthCounts, month, 15) !== undefined || (group.group && !ROOTS.has(group.group) && few(group.group) !== undefined)) return [];
      return [{ label: group.name, detail: `${counts.get(month)} in ${monthName(month)}, usually about ${Math.round(usual)}`, key: `${group.id}|${month}`, sign: String(counts.get(month)) }];
    },
  },
  {
    id: "group-month-high", label: "No group far above its other months",
    title: "A group far above its other months", why: "Three times the average of its other months, though no single ledger in it stands out. Look for entries made twice.",
    groupMonth: (group, month, ctx) => {
      const kind = ctx.kindOfGroup(group.id);
      const { sums } = ctx.groupSums(group.id);
      if ((kind !== "income" && kind !== "expense" && kind !== "drawings") || ctx.under(group.id).length < 2 || sums.size < 5 || !sums.has(month)) return undefined;
      const usual = usualWhenHigh(sums, month, 50000);
      const explained = ctx.under(group.id).some((item) => usualWhenHigh(item.sums, month, 20000) !== undefined) || (ctx.children.get(group.id) ?? []).some((child) => usualWhenHigh(ctx.groupSums(child.id).sums, month, 50000) !== undefined);
      return usual === undefined || explained ? [] : [{ label: group.name, detail: `${rupees(sums.get(month)!)} in ${monthName(month)}, usually about ${rupees(Math.round(usual))}`, key: `${group.id}|${month}`, sign: String(Math.round(sums.get(month)!)) }];
    },
  },
];

/** Months with nothing in an income or expense group that has something in almost all the others. */
function groupGaps(id: string, ctx: Context): { first: string; months: string[] } | undefined {
  const kind = ctx.kindOfGroup(id);
  const { counts } = ctx.groupSums(id);
  if ((kind !== "income" && kind !== "expense" && kind !== "drawings") || ctx.under(id).length < 2 || counts.size < 5) return undefined;
  const first = Array.from(counts.keys()).sort()[0];
  const months = ctx.months.filter((month) => month > first && ctx.isOver(month) && !counts.has(month));
  return { first, months: months.length <= 2 ? months : [] };
}

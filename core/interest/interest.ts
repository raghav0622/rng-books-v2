import dayjs from "dayjs";
import { bankOf } from "../insights/checkRule";

/** 12% a year, or ₹2 on every ₹100 a month. */
export type Rate = { rate: number; per: "year" | "month" };
export type Days = { from: Date; to: Date };
export type InterestLine = Days & { days: number; balance: number; interest: number };
type Row = { date: Date; type: "CR" | "DR"; amount: number };

const round = (value: number) => Math.round(value * 100) / 100;
const start = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const nextDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);

/** A day as a number. For a monthly rate every month has 30, so that a month's interest is the same in all of them. */
const dayNumber = (date: Date, per: Rate["per"]) =>
  per === "year"
    ? Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000)
    : date.getFullYear() * 360 + date.getMonth() * 30 + Math.min(date.getDate() - 1, 30);

/**
 * Simple interest on the balance at the end of each day, first and last day
 * counted, one line for as long as the balance stays the same. Signed like the
 * balance: in an account, above zero is interest you get.
 */
export function interestOn<R extends Row>(
  rows: R[],
  { from, to, rate, per, without }: Days & Rate & { /** Entries that do not count, such as interest added before. */ without?: (row: R) => boolean }
): { lines: InterestLine[]; total: number; days: number } {
  const [first, end] = [start(from), nextDay(to)];
  const moves = rows
    .filter((row) => !without?.(row))
    .map((row) => ({ day: start(row.date), value: row.type === "CR" ? row.amount : -row.amount }))
    .filter((move) => move.day < end)
    .sort((a, b) => a.day.getTime() - b.day.getTime());

  const lines: InterestLine[] = [];
  let balance = 0;
  let at = first;
  const until = (next: Date) => {
    const days = dayNumber(next, per) - dayNumber(at, per);
    if (next > at && days > 0 && balance)
      lines.push({ from: at, to: new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1), days, balance, interest: round((balance * rate * days) / (per === "year" ? 36500 : 3000)) });
    if (next > at) at = next;
  };
  moves.forEach((move) => {
    if (move.day > first) until(move.day);
    balance = round(balance + move.value);
  });
  until(end);
  return {
    lines,
    total: round(lines.reduce((sum, line) => sum + line.interest, 0)),
    days: lines.reduce((sum, line) => sum + line.days, 0),
  };
}

export type InterestStep = Days & { days: number; on: number; interest: number };

/**
 * Interest on one amount from the day it is given to the day it comes back,
 * that day not counted. `every`: after so many months it is added to the
 * amount and bears interest itself; 0 is simple interest.
 */
export function interestFor({ amount, from, to, rate, per, every }: Days & Rate & { amount: number; every: 0 | 1 | 3 | 6 | 12 }) {
  const lines: InterestStep[] = [];
  const [first, end] = [start(from), start(to)];
  let on = amount;
  let at = first;
  const add = (next: Date, part: number) => {
    const interest = round((on * rate * part) / 100);
    lines.push({ from: at, to: next, days: dayNumber(next, per) - dayNumber(at, per), on, interest });
    on = round(on + interest);
    at = next;
  };
  for (let step = 1; every; step++) {
    const next = dayjs(first).add(step * every, "month").toDate();
    if (next > end) break;
    add(next, per === "year" ? every / 12 : every);
  }
  const days = dayNumber(end, per) - dayNumber(at, per);
  if (days > 0) add(end, days / (per === "year" ? 365 : 30));
  return { lines, days: lines.reduce((sum, line) => sum + line.days, 0), interest: round(on - amount), total: on };
}

const shown = (date: Date) => dayjs(date).format("DD-MM-YY");
export const rateText = ({ rate, per }: Rate) => (per === "year" ? `${rate}% a year` : `₹${rate} on 100 a month`);

/** The same rate in the other way of saying it, so that a wrong choice between them shows. */
export const otherWay = ({ rate, per }: Rate) =>
  rate ? `= ${rateText(per === "year" ? { rate: round(rate / 12), per: "month" } : { rate: round(rate * 12), per: "year" })}` : null;

/** The entry's narration. The next time it tells the rate, and up to which day interest was added. */
export const interestNote = ({ from, to, ...rate }: Days & Rate) => `Interest @ ${rateText(rate)}, ${shown(from)} to ${shown(to)}`;

const NOTE = /Interest @ (₹?)(\d+(?:\.\d+)?)(% a year| on 100 a month), (\d\d)-(\d\d)-(\d\d) to (\d\d)-(\d\d)-(\d\d)/;

export function readInterestNote(text?: string | null): (Days & Rate) | null {
  const found = NOTE.exec(text ?? "");
  if (!found) return null;
  const [d1, m1, y1, d2, m2, y2] = found.slice(4).map(Number);
  return { from: new Date(2000 + y1, m1 - 1, d1), to: new Date(2000 + y2, m2 - 1, d2), rate: Number(found[2]), per: found[1] ? "month" : "year" };
}

/** The newest interest entry of a book, and the ledger it went to. */
export function lastInterest(rows: { particular?: string | null; primaryBook?: string; secondaryBook?: string | null }[], bookId: string): (Days & Rate & { ledger: string | null }) | null {
  let last: ReturnType<typeof lastInterest> = null;
  rows.forEach((row) => {
    const note = readInterestNote(row.particular);
    if (note && (!last || note.to >= last.to)) last = { ...note, ledger: (row.primaryBook === bookId ? row.secondaryBook : row.primaryBook) ?? null };
  });
  return last;
}

const INTEREST = /interest|byaj|ब्याज/i;
/** Words that do not say which loan it is about. */
const ANY_LOAN = new Set("interest byaj ब्याज on from for to of the and a c ac paid pay payable received receivable receipt income expense expenses charges loan loans secured unsecured given taken other others misc parties party".split(" "));
const wordsOf = (name: string) => name.toLowerCase().split(/[^a-z\u0900-\u097f]+/).filter((word) => word && !ANY_LOAN.has(word));

/** The ledger this book's interest most likely goes to, by its name: "Interest on Car Loan" for "HDFC Car Loan". */
export function interestLedger<L extends { name: string; kind: string }>(ledgers: L[], book: { name: string; get: boolean }): L | undefined {
  const own = new Set(wordsOf(book.name));
  if (bankOf(book.name) || /\b(fd|rd|deposit)\b/i.test(book.name)) own.add("bank");
  const fits = ledgers
    .filter((ledger) => INTEREST.test(ledger.name) && ledger.kind !== (book.get ? "expense" : "income"))
    .map((ledger) => {
      const words = wordsOf(ledger.name);
      return { ledger, same: words.filter((word) => own.has(word)).length, any: !words.length };
    })
    .filter((one) => one.same || one.any);
  return fits.sort((a, b) => b.same - a.same)[0]?.ledger;
}

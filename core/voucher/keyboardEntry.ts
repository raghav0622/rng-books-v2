import dayjs from "dayjs";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** "Wed, " before a date says nothing that the date does not. */
const WEEKDAY = /^(sun|mon|tue|wed|thu|fri|sat)[a-z]*[\s,.]+(?=\d)/;

const startOfDay = (date: Date) => dayjs(date).startOf("day");

/**
 * A date typed the short way, read inside the financial year:
 * "t" today, "5" the 5th of `base`'s month, "5/4" or "5 apr" 5 April in the
 * year, "5/4/26" or "05.04.2026" in full. Separators: / . - or a space.
 * Returns null when it is not a date.
 */
export function parseSmartDate(
  text: string,
  options: { fyStart: Date; fyEnd: Date; base?: Date; today?: Date }
): Date | null {
  const raw = text.trim().toLowerCase();
  if (!raw) return null;
  const today = startOfDay(options.today ?? new Date());
  if (raw === "t" || raw === "today") return today.toDate();
  if (raw === "y" || raw === "yesterday") return today.subtract(1, "day").toDate();

  const parts = raw.replace(WEEKDAY, "").split(/[\s/.\-,]+/).filter(Boolean);
  if (parts.length < 1 || parts.length > 3) return null;
  const day = Number(parts[0]);
  if (!/^\d{1,2}$/.test(parts[0]) || day < 1 || day > 31) return null;

  let month: number | null = null;
  if (parts.length > 1) {
    const word = parts[1];
    if (/^\d{1,2}$/.test(word)) {
      month = Number(word) - 1;
    } else {
      const found = MONTHS.findIndex((name) => word.startsWith(name));
      month = found >= 0 ? found : null;
    }
    if (month === null || month < 0 || month > 11) return null;
  }

  const build = (year: number, monthIndex: number) => {
    const first = dayjs(new Date(year, monthIndex, 1));
    // No 31 June: a day the month does not have is not a date.
    if (day > first.daysInMonth()) return null;
    return first.date(day);
  };

  if (parts.length === 3) {
    if (!/^\d{2}(\d{2})?$/.test(parts[2])) return null;
    const year = parts[2].length === 2 ? 2000 + Number(parts[2]) : Number(parts[2]);
    return build(year, month!)?.toDate() ?? null;
  }

  const start = startOfDay(options.fyStart);
  const end = startOfDay(options.fyEnd);
  const inYear = (date: dayjs.Dayjs | null) =>
    !!date && !date.isBefore(start) && !date.isAfter(end);

  if (month === null) {
    // Only a day: the month of the last date used, else this month.
    const base = dayjs(options.base ?? today.toDate());
    return build(base.year(), base.month())?.toDate() ?? null;
  }
  // Day and month: whichever year puts it inside the financial year.
  for (const year of [start.year(), end.year()]) {
    const date = build(year, month);
    if (inYear(date)) return date!.toDate();
  }
  return build(start.year(), month)?.toDate() ?? null;
}

/**
 * How many days a key moves a date. ↑ ↓ and + always do; ← → and − only while the
 * whole date is marked: in a date that is being typed they have their own work.
 */
export function daysFromKey(key: string, marked: boolean): number {
  if (key === "ArrowUp" || key === "+" || key === "=") return 1;
  if (key === "ArrowDown") return -1;
  if (!marked) return 0;
  return key === "ArrowRight" ? 1 : key === "ArrowLeft" || key === "-" ? -1 : 0;
}

/** The date so many days on, or the last one of the year on that side: outside it no entry can be saved. */
export function stepDate(date: Date, days: number, { fyStart, fyEnd }: { fyStart?: Date; fyEnd?: Date }): Date {
  const next = startOfDay(date).add(days, "day");
  if (fyStart && next.isBefore(startOfDay(fyStart))) return startOfDay(fyStart).toDate();
  return (fyEnd && next.isAfter(startOfDay(fyEnd)) ? startOfDay(fyEnd) : next).toDate();
}

/**
 * Amount written as a sum: "1250*12", "45,000 + 1800", "(500+250)/2". A percent
 * is of what stands before it: "1000+18%" is 1180, "2000*18%" is 360. Returns
 * the value to paise, or null when it is not a sum.
 */
export function evaluateAmount(text: string): number | null {
  const source = text.replace(/[,₹\s]/g, "").replace(/[x×]/gi, "*").replace(/÷/g, "/");
  if (!source || !/^[\d.+\-*/()%]+$/.test(source)) return null;
  let at = 0;

  const number = (): number | null => {
    const match = /^(\d+\.?\d*|\.\d+)/.exec(source.slice(at));
    if (!match) return null;
    at += match[0].length;
    return Number(match[0]);
  };
  const factor = (): number | null => {
    if (source[at] === "-") {
      at += 1;
      const value = factor();
      return value === null ? null : -value;
    }
    if (source[at] === "+") {
      at += 1;
      return factor();
    }
    if (source[at] === "(") {
      at += 1;
      const value = sum();
      if (value === null || source[at] !== ")") return null;
      at += 1;
      return value;
    }
    return number();
  };
  const part = (): { value: number; percent: boolean } | null => {
    const value = factor();
    if (value === null) return null;
    const percent = source[at] === "%";
    if (percent) at += 1;
    return { value: percent ? value / 100 : value, percent };
  };
  /** `percent`: nothing but a percentage. */
  const product = (): { value: number; percent: boolean } | null => {
    let all = part();
    while (all && (source[at] === "*" || source[at] === "/")) {
      const op = source[at];
      at += 1;
      const next = part();
      if (!next || (op === "/" && next.value === 0)) return null;
      all = { value: op === "*" ? all.value * next.value : all.value / next.value, percent: false };
    }
    return all;
  };
  const sum = (): number | null => {
    const first = product();
    // "18%" alone is a rate, not an amount.
    if (!first || first.percent) return null;
    let { value } = first;
    while (source[at] === "+" || source[at] === "-") {
      const op = source[at];
      at += 1;
      const next = product();
      if (!next) return null;
      const by = next.percent ? value * next.value : next.value;
      value = op === "+" ? value + by : value - by;
    }
    return value;
  };

  const value = sum();
  if (value === null || at !== source.length || !Number.isFinite(value)) return null;
  return Math.round(value * 100) / 100;
}

/** True when the text is a sum to work out, not a plain number. */
export const isSum = (text: string) => /[\d%)]\s*[+\-*/x×÷]\s*[\d(]/i.test(text.replace(/,/g, ""));

/** A typed key for the Type field: D is DR, C is CR. */
export function typeFromKey(key: string): "CR" | "DR" | null {
  // + (or =, the same key without Shift) and ↑ are CR: the book goes up. − and ↓ are DR.
  const k = key.toLowerCase();
  if (k === "c" || k === "+" || k === "=" || k === "arrowup") return "CR";
  if (k === "d" || k === "-" || k === "arrowdown") return "DR";
  return null;
}

/**
 * CR or DR from the box of the amount: C and D, which no sum has in it; + and −
 * in front of everything, behind a figure they add and take away; Shift with
 * ↑ and ↓. Shift + Space turns it round.
 */
export function typeFromAmountKey(
  { key, shiftKey, ctrlKey, metaKey, altKey }: { key: string; shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
  type: "CR" | "DR",
  atStart: boolean
): "CR" | "DR" | null {
  if (ctrlKey || metaKey || altKey) return null;
  if (shiftKey && key === " ") return type === "CR" ? "DR" : "CR";
  const says = /^[cd]$/i.test(key) || (shiftKey && key.startsWith("Arrow")) || (atStart && (key === "+" || key === "-"));
  return says ? typeFromKey(key) : null;
}

export type QuickEntry = { words: string; amount: number };

/**
 * "rent 45000" or "45,000 rent" typed in search: the words, and the amount
 * (a sum like "1250*12" works too). Null when there is no amount.
 */
export function parseQuickEntry(query: string): QuickEntry | null {
  const tokens = query.trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 2) return null;
  const amountAt = tokens.findIndex((token) => /\d/.test(token) && evaluateAmount(token) !== null);
  if (amountAt < 0) return null;
  const amount = evaluateAmount(tokens[amountAt])!;
  const words = tokens.filter((_, index) => index !== amountAt).join(" ");
  if (amount <= 0 || !/[a-z]/i.test(words)) return null;
  return { words, amount };
}

const MONEY_IN = /\b(received|receipt|recd|sale|sales|sold|from|income|refund|deposit)\b/i;

/**
 * Likely type for a quick entry: paying rent or salary is DR (an account
 * goes down, an expense ledger gets its Dr); words such as "received" or
 * "sale" make it CR (money in, an income ledger gets its Cr). Accounts and
 * ledgers agree on this, so the book does not change the guess.
 */
export function guessEntryType(words: string): "CR" | "DR" {
  return MONEY_IN.test(words) ? "CR" : "DR";
}

/**
 * Books whose name has a word starting with each typed word ("rent" finds
 * Office Rent, not Current), best (shortest name) first.
 */
export function matchBooks<T extends { name: string }>(books: T[], words: string, limit = 3): T[] {
  const parts = words.toLowerCase().split(/\s+/).filter(Boolean);
  const starts = (book: T, part: string) =>
    book.name.toLowerCase().split(/[^a-z0-9]+/).some((word) => word.startsWith(part));
  let found = books.filter((book) => parts.every((part) => starts(book, part)));
  // "shop rent" may name a book called "Rent": fall back to any one word.
  if (!found.length) found = books.filter((book) => parts.some((part) => part.length > 2 && starts(book, part)));
  return [...found].sort((a, b) => a.name.length - b.name.length).slice(0, limit);
}

type SideRow = { type: "CR" | "DR"; primaryBook?: string; secondaryBook?: string };

/**
 * Books that are most often on the other side of `bookId`, from that book's own
 * last entries: the ones used with this type (DR / CR) come first.
 */
export function usualBooks(rows: SideRow[], bookId: string, type: "CR" | "DR", limit = 6): string[] {
  const seen = new Map<string, { same: number; all: number }>();
  rows.slice(-400).forEach((row) => {
    const other = row.primaryBook === bookId ? row.secondaryBook : row.primaryBook;
    if (!other || other === bookId) return;
    const count = seen.get(other) ?? { same: 0, all: 0 };
    seen.set(other, { same: count.same + (row.type === type ? 1 : 0), all: count.all + 1 });
  });
  return Array.from(seen)
    .sort(([, a], [, b]) => b.same - a.same || b.all - a.all)
    .slice(0, limit)
    .map(([id]) => id);
}

type NoteRow = {
  particular?: string | null;
  date: Date | { toDate(): Date } | string;
  primaryBook?: string;
  secondaryBook?: string;
};

const timeOf = (value: NoteRow["date"]) =>
  value instanceof Date
    ? value.getTime()
    : typeof value === "string"
      ? new Date(value).getTime()
      : value.toDate().getTime();

/** Narrations used before with `bookId`, newest first, one per wording. */
export function pastNarrations(rows: NoteRow[], bookId: string, limit = 6): string[] {
  const latest = new Map<string, { text: string; time: number }>();
  rows.forEach((row) => {
    const text = row.particular?.trim();
    if (!text || (row.primaryBook !== bookId && row.secondaryBook !== bookId)) return;
    const key = text.toLowerCase();
    const time = timeOf(row.date);
    const seen = latest.get(key);
    if (!seen || seen.time < time) latest.set(key, { text, time });
  });
  return Array.from(latest.values())
    .sort((a, b) => b.time - a.time)
    .slice(0, limit)
    .map((item) => item.text);
}

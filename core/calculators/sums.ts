import dayjs from "dayjs";

/*
 * What the calculators work out. Rates of tax are those of the year 2026-27
 * (Income-tax Act 2025); every one of them can be typed over in its calculator.
 */

const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const sum = <T,>(list: T[], of: (item: T) => number) => round(list.reduce((all, item) => all + of(item), 0));

/** The financial year of a day: "2026-27". */
const yearOf = (date: Date) => {
  const from = dayjs(date).subtract(3, "month").year();
  return `${from}-${String(from + 1).slice(2)}`;
};

/* The tape */

export type TapeLine = { text: string; value: number };
export const tapeTotal = (lines: TapeLine[]) => sum(lines, (line) => line.value);

const figure = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** With commas and paise, without the rupee sign. */
export const plain = (value: number) => figure.format(value);

/** "1250*12" as it is written by hand: "1250 × 12". */
export const written = (text: string) =>
  text
    .replace(/\s*[*x×]\s*/gi, " × ")
    .replace(/\s*[/÷]\s*/g, " ÷ ")
    .replace(/([\d%)])\s*\+\s*/g, "$1 + ")
    .replace(/([\d%)])\s*-\s*/g, "$1 − ");
/** Only a number was typed: there is nothing to say how it came. */
export const isPlain = ({ text }: TapeLine) => /^\s*-?[\d,.\s]+$/.test(text);

export const tapeText = (lines: TapeLine[]) =>
  [...lines.map((line) => (isPlain(line) ? plain(line.value) : `${written(line.text)} = ${plain(line.value)}`)), `Total ${plain(tapeTotal(lines))}`].join("\n");

/* GST */

export const GST_RATES = [5, 18, 40, 3];
export type Gst = { taxable: number; cgst: number; sgst: number; igst: number; tax: number; total: number };

/** `inside`: the amount has the tax in it. `away`: from or to another state, so it is one IGST. */
export function gst({ amount, rate, inside, away }: { amount: number; rate: number; inside: boolean; away: boolean }): Gst {
  const exact = (amount * rate) / (inside ? 100 + rate : 100);
  // CGST and SGST are always the same, so an odd paisa goes to the price.
  const half = away ? 0 : round(exact / 2);
  const igst = away ? round(exact) : 0;
  const tax = round(half * 2 + igst);
  const taxable = inside ? round(amount - tax) : amount;
  return { taxable, cgst: half, sgst: half, igst, tax, total: round(taxable + tax) };
}

/* Loans */

type Loan = { amount: number; /** % a year. */ rate: number; months: number };

/** One month's EMI on what is left of the loan, to the rupee as banks do. */
export function emiOf({ amount, rate, months }: Loan): number {
  const month = rate / 1200;
  if (!month) return Math.round(amount / months);
  const grown = (1 + month) ** months;
  return Math.round((amount * month * grown) / (grown - 1));
}

export type EmiRow = { no: number; date: Date; emi: number; interest: number; principal: number; left: number };

export function emiRows({ first, ...loan }: Loan & { /** The day of the first EMI. */ first: Date }): EmiRow[] {
  const emi = emiOf(loan);
  const rows: EmiRow[] = [];
  let left = loan.amount;
  for (let no = 1; no <= loan.months && left > 0; no++) {
    const interest = round((left * loan.rate) / 1200);
    // The last one takes what is left.
    const principal = no === loan.months ? left : Math.min(left, round(emi - interest));
    left = round(left - principal);
    rows.push({ no, date: dayjs(first).add(no - 1, "month").toDate(), emi: round(principal + interest), interest, principal, left });
  }
  return rows;
}

export type LoanYear = { year: string; count: number; interest: number; principal: number; left: number };

/** The EMIs of each financial year together. */
export function byYear(rows: EmiRow[]): LoanYear[] {
  const years: LoanYear[] = [];
  rows.forEach((row) => {
    const year = yearOf(row.date);
    if (years[years.length - 1]?.year !== year) years.push({ year, count: 0, interest: 0, principal: 0, left: 0 });
    const own = years[years.length - 1];
    own.count += 1;
    own.interest = round(own.interest + row.interest);
    own.principal = round(own.principal + row.principal);
    own.left = row.left;
  });
  return years;
}

/* Deposits: banks add the interest every three months */

export type Deposit = { paid: number; interest: number; total: number };
const deposit = (paid: number, total: number): Deposit => ({ paid, interest: round(total - paid), total: round(total) });

export function fdOf({ amount, rate, months }: Loan): Deposit {
  const quarters = Math.floor(months / 3);
  // Simple interest for the months after the last full quarter.
  return deposit(amount, amount * (1 + rate / 400) ** quarters * (1 + (rate * (months - quarters * 3)) / 1200));
}

/** `amount` is put in every month. */
export function rdOf({ amount, rate, months }: Loan): Deposit {
  let total = 0;
  for (let left = 1; left <= months; left++) total += amount * (1 + rate / 400) ** (left / 3);
  return deposit(amount * months, total);
}

/* TDS */

export type TdsKind = {
  id: string;
  name: string;
  /** % of the amount without GST. */
  rate: number;
  /** In the Income-tax Act 2025, and in the one before it. */
  section: string;
  old: string;
  /** It starts above this: for one payment, in one month, in the year. */
  one?: number;
  month?: number;
  year?: number;
  /** Only what is above the year's limit. */
  above?: boolean;
  /** From the limit on, not only above it. */
  from?: boolean;
  /** Without the other side's PAN, when it is not 20%. */
  noPan?: number;
  note?: string;
};

const LAKH = 100000;
export const TDS_KINDS: TdsKind[] = [
  { id: "contractor", name: "Contractor: person or HUF", rate: 1, section: "393(1), 6(i)", old: "194C", one: 30000, year: LAKH },
  { id: "contractor-firm", name: "Contractor: firm or company", rate: 2, section: "393(1), 6(i)", old: "194C", one: 30000, year: LAKH },
  { id: "professional", name: "Professional fees", rate: 10, section: "393(1), 6(iii)", old: "194J", year: 50000 },
  { id: "technical", name: "Technical services", rate: 2, section: "393(1), 6(iii)", old: "194J", year: 50000 },
  { id: "rent", name: "Rent: land, building, furniture", rate: 10, section: "393(1), 2(ii)", old: "194I", month: 50000 },
  { id: "rent-machine", name: "Rent: plant and machinery", rate: 2, section: "393(1), 2(ii)", old: "194I", month: 50000 },
  { id: "rent-person", name: "Rent paid by a person or HUF without audit", rate: 2, section: "393(1), 2(i)", old: "194IB", month: 50000, note: "Taken once, from the last rent of the year or of the stay, on all of it." },
  { id: "commission", name: "Commission, brokerage", rate: 2, section: "393(1), 1(ii)", old: "194H", year: 20000 },
  { id: "interest", name: "Interest on a loan", rate: 10, section: "393(1), 5(iii)", old: "194A", year: 10000 },
  { id: "goods", name: "Goods bought", rate: 0.1, section: "393(1), 8(ii)", old: "194Q", year: 50 * LAKH, above: true, noPan: 5 },
  { id: "property", name: "Property bought", rate: 1, section: "393(1), 3(i)", old: "194IA", year: 50 * LAKH, from: true },
  { id: "person", name: "Work or fees, paid by a person or HUF without audit", rate: 2, section: "393(1), 6(ii)", old: "194M", year: 50 * LAKH },
];

export type Tds = { due: boolean; rate: number; /** What it is worked out on. */ on: number; tax: number };

const OWED = /payable|to pay|liabilit|देय/i;
const OWN = /receiv|refund|asset|advance|deducted by|प्राप्य/i;
/** Where TDS is kept: what you hold back is owed to the government, what is taken from you is yours to claim. */
export function tdsBook(books: { id: string; name: string; group: string }[], way: "pay" | "get") {
  const side = ({ name, group }: { name: string; group: string }) =>
    [name, group].map((text) => (OWED.test(text) ? "pay" : OWN.test(text) ? "get" : null)).find(Boolean) ?? null;
  const all = books.filter((book) => /(^|[^a-z])tds([^a-z]|$)|टीडीएस/i.test(book.name));
  return (all.find((book) => side(book) === way) ?? all.find((book) => side(book) === null))?.id;
}

/**
 * TDS on one payment. Once the year's limit is crossed it is also due on what
 * was paid `before`, unless it was `cut` from that already.
 */
export function tds({
  kind,
  amount,
  before = 0,
  cut = false,
  noPan = false,
  rate = kind.rate,
}: {
  kind: TdsKind;
  amount: number;
  before?: number;
  cut?: boolean;
  noPan?: boolean;
  rate?: number;
}): Tds {
  const all = before + amount;
  const used = noPan ? Math.max(rate, kind.noPan ?? 20) : rate;
  const crossed = !!kind.year && (kind.from ? all >= kind.year : all > kind.year);
  const on = kind.above
    ? Math.min(amount, Math.max(0, all - kind.year!))
    : crossed
      ? cut ? amount : all
      : (kind.month && amount > kind.month) || (kind.one && amount > kind.one)
        ? amount
        : 0;
  return { due: on > 0, rate: used, on: round(on), tax: Math.round((on * used) / 100) };
}

/* Depreciation, by the income-tax rates */

export const ASSETS: { name: string; rate: number }[] = [
  { name: "Machinery, car, scooter", rate: 15 },
  { name: "Computer, software, books", rate: 40 },
  { name: "Furniture, fittings", rate: 10 },
  { name: "Shop, office, godown", rate: 10 },
  { name: "House to live in", rate: 5 },
  { name: "Taxi, bus or truck on hire", rate: 30 },
  { name: "Licence, trademark, patent", rate: 25 },
];

export type DepreciationYear = {
  year: string;
  /** 31 March. */
  end: Date;
  open: number;
  /** Used in the first year; null in the others. */
  days: number | null;
  half: boolean;
  amount: number;
  close: number;
};

/**
 * On what is left of the cost each year (WDV), half in the first year when it
 * was used for less than 180 days; or the same part of the cost every year
 * (`straight`), by days in the first.
 */
export function depreciation({ cost, rate, from, years, straight }: { cost: number; rate: number; from: Date; years: number; straight: boolean }): DepreciationYear[] {
  const first = dayjs(from).startOf("day");
  const end = first.subtract(3, "month").startOf("year").add(1, "year").month(2).date(31);
  const days = end.diff(first, "day") + 1;
  const rows: DepreciationYear[] = [];
  let open = cost;
  for (let i = 0; i < years && open > 0; i++) {
    const half = !i && !straight && days < 180;
    const whole = straight ? cost * (i ? 1 : Math.min(1, days / 365)) : open / (half ? 2 : 1);
    const amount = Math.min(open, Math.round((whole * rate) / 100));
    if (!amount) break;
    const close = round(open - amount);
    const at = end.add(i, "year").toDate();
    rows.push({ year: yearOf(at), end: at, open, days: i ? null : days, half, amount, close });
    open = close;
  }
  return rows;
}

/* Percent, price, days, cash */

/** Everything "18" and "5,000" can mean together. */
export function percents(a: number, b: number) {
  const of = round((a * b) / 100);
  return { of, more: round(b + of), less: round(b - of), share: b ? round((a / b) * 100) : null, change: a ? round(((b - a) / Math.abs(a)) * 100) : null };
}

export type Trade = { cost: number; /** Profit, as a part of the cost or of the price. */ percent: number; price: number };

/** Two of cost, profit and price are known: this has the third too. Null when there is none. */
export function thirdOf({ cost, percent, price, on }: Partial<Trade> & { on: "cost" | "price" }): Trade | null {
  const part = (percent ?? 0) / 100;
  const of = on === "cost" ? 1 + part : 1 / (1 - part);
  if (cost !== undefined && price !== undefined) {
    const base = on === "cost" ? cost : price;
    return base > 0 ? { cost, price, percent: round(((price - cost) / base) * 100) } : null;
  }
  if (percent === undefined || !Number.isFinite(of) || of <= 0) return null;
  if (cost !== undefined) return { cost, percent, price: round(cost * of) };
  return price !== undefined ? { cost: round(price / of), percent, price } : null;
}

/** Days from one date to the other, below zero when it is before; also as whole months and days. */
export function between(from: Date, to: Date) {
  const [a, b] = [dayjs(from).startOf("day"), dayjs(to).startOf("day")];
  const [first, last] = a.isAfter(b) ? [b, a] : [a, b];
  const months = last.diff(first, "month");
  return { days: b.diff(a, "day"), months, rest: last.diff(first.add(months, "month"), "day") };
}

export const NOTES = [500, 200, 100, 50, 20, 10, 5, 2, 1];
/** How many of each there are, by what is written on it. */
export type Counts = Partial<Record<number, number>>;
export const countCash = (counts: Counts) => sum(NOTES, (note) => note * (counts[note] ?? 0));

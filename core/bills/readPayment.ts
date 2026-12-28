import type { PictureLine } from "./readPicture";

/** What a payment app's screen or a bank's message says about one payment. */
export type Payment = {
  amount?: number;
  /** DR: the money left the account. CR: it came in. */
  type?: "CR" | "DR";
  /** The other party. */
  name?: string;
  upiId?: string;
  date?: Date;
  reference?: string;
  /** The last digits of the own account. */
  account?: string;
};

/* ---------- words ---------- */

const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const LARGE: Record<string, number> = { thousand: 1_000, lakh: 100_000, lakhs: 100_000, lac: 100_000, crore: 10_000_000, crores: 10_000_000 };

/** "Rupees Two Thousand One Hundred Only" is 2100. Null when a word is not a number. */
export function amountFromWords(text: string): number | null {
  const words = text.toLowerCase().replace(/\b(rupees?|only|and)\b|[-,.]/g, " ").trim().split(/\s+/);
  const valueOf = (list: string[]) => {
    let total = 0;
    let part = 0;
    for (const word of list) {
      if (ONES.includes(word)) part += ONES.indexOf(word);
      else if (TENS.includes(word)) part += 20 + 10 * TENS.indexOf(word);
      else if (word === "hundred") part = (part || 1) * 100;
      else if (LARGE[word]) {
        total += (part || 1) * LARGE[word];
        part = 0;
      } else return NaN;
    }
    return total + part;
  };
  let paise = 0;
  if (/^(paise|paisa)$/.test(words[words.length - 1])) {
    words.pop();
    // "… Seventy, Twenty Five Paise": one word, or a ten with its one.
    const one = ONES.indexOf(words[words.length - 1]);
    const two = one > 0 && one < 10 && TENS.includes(words[words.length - 2]);
    paise = valueOf(words.splice(two ? -2 : -1)) / 100;
  }
  const amount = valueOf(words) + paise;
  return amount > 0 ? amount : null;
}

/** Shouted names in normal letters; short forms such as LIC or JVVNL stay. */
const SHORT = new Set("LIC SBI HDFC ICICI IOB PNB BOB BSNL LPG GST TDS EMI SIP PPF RD FD UPI HUF LLP CA DR II III".split(" "));
const calm = (name: string) =>
  /[a-z]/.test(name)
    ? name
    : name.replace(/[A-Z]+/g, (word) =>
        word === "AND" || word === "OF" || word === "THE" ? word.toLowerCase() : SHORT.has(word) || (word.length > 3 && !/[AEIOUY]/.test(word)) ? word : word[0] + word.slice(1).toLowerCase()
      );

/* ---------- numbers and days ---------- */

const NUMBER = String.raw`\d[\d,]*(?:\.\d{1,2})?`;
/** The sign of the rupee, and what the reader makes of it. */
const MONEY = new RegExp(String.raw`(?:[₹¥€£%₨]|\brs\.?|\binr)\s*(${NUMBER})(?![\d%])`, "gi");
const numberOf = (text: string) => Number(text.replace(/,/g, ""));

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const DAY = 86_400_000;
/** Older than this, or later than tomorrow, is a wrong reading. */
const known = (date: Date, now: Date) => date.getTime() <= now.getTime() + DAY && date.getTime() >= now.getTime() - 400 * DAY;

function makeDate(year: number | null, month: number, day: number, now: Date): Date | null {
  const years = year === null ? [now.getFullYear(), now.getFullYear() - 1] : [year < 100 ? 2000 + year : year];
  for (const one of years) {
    const date = new Date(one, month, day);
    if (date.getMonth() === month && date.getDate() === day && known(date, now)) return date;
  }
  return null;
}

/** The first day that stands in the text: 5 Dec 2026, 05Dec26, Dec 5 2026, 05/12/26, 2026-12-05, or 5 Dec. */
function dayIn(text: string, now: Date): Date | null {
  const month = MONTHS.join("|");
  const forms: [RegExp, (found: RegExpExecArray) => Date | null][] = [
    [new RegExp(String.raw`(?<![\d])(\d{1,2})(?:st|nd|rd|th)?[\s-]*(${month})[a-z]*(?:[\s,.-]*'?(\d{4}|\d{2})(?![\d:]))?`, "gi"), ([, d, m, y]) => makeDate(y ? Number(y) : null, MONTHS.indexOf(m.toLowerCase()), Number(d), now)],
    [new RegExp(String.raw`\b(${month})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b`, "gi"), ([, m, d, y]) => makeDate(Number(y), MONTHS.indexOf(m.toLowerCase()), Number(d), now)],
    [/(?<!\d)(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/g, ([, d, m, y]) => makeDate(Number(y), Number(m) - 1, Number(d), now)],
    [/(?<!\d)(20\d\d)-(\d\d)-(\d\d)(?!\d)/g, ([, y, m, d]) => makeDate(Number(y), Number(m) - 1, Number(d), now)],
  ];
  let first: { at: number; date: Date } | null = null;
  forms.forEach(([form, make]) => {
    for (let found = form.exec(text); found; found = form.exec(text)) {
      const date = make(found);
      if (date && (!first || found.index < first.at)) first = { at: found.index, date };
    }
  });
  return (first as { date: Date } | null)?.date ?? null;
}

/** A UPI number begins with the last digit of the year and the day of the year: 6339… is 5 December 2026. */
function dayOfUpi(reference: string | undefined, now: Date): Date | null {
  if (!reference || !/^\d{12}$/.test(reference)) return null;
  const day = Number(reference.slice(1, 4));
  if (day < 1 || day > 366) return null;
  const year = [now.getFullYear(), now.getFullYear() - 1].find((one) => one % 10 === Number(reference[0]));
  if (!year) return null;
  const date = new Date(year, 0, day);
  return date.getFullYear() === year && known(date, now) ? date : null;
}

function referenceIn(text: string): string | undefined {
  const label = String.raw`(?:upi\s*(?:transaction|txn|ref(?:erence)?)?\.?\s*(?:id|no|number)?|utr(?:\s*(?:no|number))?|rrn|ref(?:erence)?\s*(?:no|number|id)?)`;
  return (
    new RegExp(String.raw`\b${label}[\s.:#-]*(\d{12})(?!\d)`, "i").exec(text)?.[1] ??
    new RegExp(String.raw`\b(?:utr|rrn|ref(?:erence)?)\s*(?:no|number|id)?[\s.:#-]*(?=[a-z0-9]*\d{6})([a-z0-9]{8,22})\b`, "i").exec(text)?.[1] ??
    /(?<![\dx*])\d{12}(?!\d)/i.exec(text)?.[0]
  );
}

const UPI_ID = /([a-z0-9][a-z0-9._-]{1,})@([a-z]{2,})/i;
/** "XX1234", "X1234", "*1234": the end of an account number. */
const TAIL = /(?:x{1,}|\*+|•+|\.{3,})\s*-?(\d{3,4})(?!\d)/i;

/** A name without what stands around it. */
function nameOf(text: string): string | undefined {
  const name = text
    .replace(MONEY, " ")
    .replace(/\([^)]*\)?|\s{2,}.*$/g, " ")
    .replace(/[^a-z0-9\u0900-\u097f.&'()@_ -]+/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s.&'_-]+|[\s&'_,-]+$/g, "")
    .trim();
  const upi = UPI_ID.exec(name);
  if (upi) return upi[1];
  return /[a-z\u0900-\u097f]{2}/i.test(name) ? calm(name).slice(0, 60) : undefined;
}

/* ---------- a message from the bank ---------- */

const MESSAGE = /\b(?:debited|credited|sent|spent)\b/i;

function fromMessage(text: string, now: Date): Payment | null {
  // The newest message stands at the bottom.
  const one = text
    .split(/(?=\bDear\b)/i)
    .reverse()
    .find((piece) => MESSAGE.test(piece) && /\d/.test(piece));
  if (!one) return null;
  const money = new RegExp(String.raw`\b(debited|credited|sent|spent)\b\s*(?:by|with|for|of)?\s*(?:₹|rs\.?|inr)?\s*(${NUMBER})(?!\d)`, "i").exec(one);
  const before = new RegExp(String.raw`(?:₹|\brs\.?|\binr)\s*(${NUMBER})\s*(?:has been|was|is)?\s*(debited|credited|sent|spent)`, "i").exec(one);
  const [amount, word] = before && (!money || before.index < money.index) ? [before[1], before[2]] : money ? [money[2], money[1]] : [];
  if (!amount || !word) return null;
  const type = /credited/i.test(word) ? "CR" : "DR";
  const name = (type === "DR"
    ? /\b(?:trf to|transferred to|transfer to|paid to|to vpa|to|at)\s+(?=[a-z])(.+?)(?=\s*(?:\(|\bref|\bupi\b|\butr|\bon\s+\d|[.;,](?:\s|$)|\bnot you|$))/i.exec(one) ?? /[;.]\s*([a-z][\w .&'-]+?)\s+credited\b/i.exec(one)
    : /\b(?:transfer from|received from|from vpa|from|by)\s+(?=[a-z])(?!rs\b|inr\b|a\/c)(.+?)(?=\s*(?:\(|\bref|\bupi\b|\butr|\bon\s+\d|[.;,](?:\s|$)|$))/i.exec(one))?.[1];
  const reference = referenceIn(one);
  return {
    amount: numberOf(amount),
    type,
    name: name && !/^(?:your|a\/c|bank|block)\b/i.test(name) ? nameOf(name) : undefined,
    upiId: UPI_ID.exec(name ?? "")?.[0].toLowerCase(),
    date: dayIn(one, now) ?? dayOfUpi(reference, now) ?? undefined,
    reference,
    account: TAIL.exec(one)?.[1],
  };
}

/* ---------- a payment app's screen ---------- */

type Row = { text: string; cells: string[]; h: number };

/** Lines that stand beside each other: a label and its value, a name and its amount. */
function rowsOf(lines: PictureLine[]): Row[] {
  const rows: PictureLine[][] = [];
  [...lines]
    .sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2))
    .forEach((line) => {
      const last = rows[rows.length - 1];
      const middle = (item: PictureLine) => item.y + item.h / 2;
      const beside = last && Math.abs(middle(last[0]) - middle(line)) < 0.6 * Math.min(last[0].h, line.h);
      if (beside) last.push(line);
      else rows.push([line]);
    });
  return rows.map((row) => {
    const cells = [...row].sort((a, b) => a.x - b.x).map((line) => line.text);
    return { cells, text: cells.join("  "), h: Math.max(...row.map((line) => line.h)) };
  });
}

const GIVEN = /^(?:paid to|sent to|transferred to|to|beneficiary(?: name)?|payee(?: name)?|receiver(?: name)?|merchant)\b\s*:?\s*/i;
const TAKEN = /^(?:received from|money received from|from|paid by|sender(?: name)?)\b\s*:?\s*/i;
const NOT_THIS = /balance|\bbal\b|cashback|reward|\bwon\b|offer|limit|scratch|coupon/i;
const DONE = /success|completed|paid|debited|credited|received|sent\b|transfer|upi|utr|processed/i;

function fromScreen(rows: Row[], now: Date): Payment | null {
  const flat = rows.map((row) => row.text).join(" ");
  if (!DONE.test(flat)) return null;

  const words = rows.map((row) => (/rupees?\b/i.test(row.text) ? amountFromWords(row.text) : null)).find((amount) => amount !== null) ?? null;
  const amounts = rows
    .filter((row) => !NOT_THIS.test(row.text))
    .flatMap((row) => Array.from(row.text.matchAll(MONEY), (found) => ({ amount: numberOf(found[1]), h: row.h })))
    .filter(({ amount }) => amount > 0);
  // The payment itself is written largest.
  const largest = amounts.reduce<(typeof amounts)[number] | null>((best, one) => (!best || one.h > 1.15 * best.h ? one : best), null);

  let type: Payment["type"];
  let name: string | undefined;
  let nameRow = -1;
  for (let i = 0; i < rows.length && !name; i += 1) {
    const label = GIVEN.exec(rows[i].text) ?? TAKEN.exec(rows[i].text);
    // "To Verma", "To:", "Paid to", but not "Today" or "Total" (the word border) nor "To Account".
    if (!label || /^(?:to|from)\s*:?\s*(?:a\/c|account|bank)/i.test(rows[i].text)) continue;
    type ??= GIVEN.test(rows[i].text) ? "DR" : "CR";
    const rest = nameOf(rows[i].text.slice(label[0].length));
    const next = rows[i + 1]?.cells.find((cell) => (nameOf(cell)?.length ?? 0) > 2);
    name = rest ?? (next ? nameOf(next) : undefined);
    nameRow = i;
  }
  if (/\bdebited from\b|\bdebit account\b/i.test(flat)) type = "DR";
  else if (/\bcredited to\b/i.test(flat)) type = "CR";
  type ??= /paid|payment|sent|transfer/i.test(flat) ? "DR" : /received/i.test(flat) ? "CR" : undefined;

  // The own account: not the one that belongs to the other party.
  const theirs = type === "CR" ? /\bfrom\b|sender|remitter/i : /beneficiary|payee|receiver|\bto\b|credit account/i;
  const account = rows
    .map((row, i) => {
      const tail = TAIL.exec(row.text)?.[1] ?? /\bbank\b.*?\b(\d{4})$/i.exec(row.text)?.[1];
      const label = `${rows[i - 1] && !TAIL.test(rows[i - 1].text) ? rows[i - 1].text : ""} ${row.text}`;
      const own = theirs.test(row.text) ? false : !(theirs.test(label) && !/debited|credited/i.test(label));
      return tail && own ? tail : null;
    })
    .find(Boolean);

  const upiIds = rows.map((row, i) => ({ i, id: UPI_ID.exec(row.text)?.[0].toLowerCase() })).filter((one) => one.id);
  const close = upiIds.find((one) => one.i > nameRow && one.i <= nameRow + 2)?.id;
  // Further down both parties stand with their UPI ids, each under its name.
  const under = upiIds.find((one) => name && [rows[one.i].text, rows[one.i - 1]?.text ?? ""].some((text) => text.toLowerCase().includes(name!.toLowerCase())))?.id;

  const reference = referenceIn(flat);
  const payment: Payment = {
    amount: words ?? largest?.amount,
    type,
    name,
    upiId: close ?? under,
    date: dayIn(flat, now) ?? dayOfUpi(reference, now) ?? undefined,
    reference,
    account: account ?? undefined,
  };
  return payment.amount !== undefined || (payment.name && payment.reference) ? payment : null;
}

/** The payment on a screenshot; null when it shows something else. What is not certain stays out. */
export function readPayment(lines: PictureLine[], now = new Date()): Payment | null {
  const rows = rowsOf(lines);
  const flat = rows.map((row) => row.text).join(" ");
  const own = String.raw`\b(?:a\/c|ac|acct|account)\b`;
  const message = new RegExp(String.raw`${own}.{0,60}\b(?:debited|credited)\b|\b(?:debited|credited|sent)\b.{0,60}${own}`, "i").test(flat) && !/\bsuccessful/i.test(flat);
  return (message ? fromMessage(flat, now) : null) ?? fromScreen(rows, now);
}

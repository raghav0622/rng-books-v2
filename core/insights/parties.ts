import dayjs from "dayjs";

type Line = {
  date: Date | { toDate(): Date } | string;
  type: "CR" | "DR";
  amount: number;
};

const toDate = (value: Line["date"]) =>
  value instanceof Date ? value : typeof value === "string" ? new Date(value) : value.toDate();

export type Ageing = {
  /** Signed like the book's balance: + is Dr for an account. */
  balance: number;
  /** Still unpaid, by age in days on `asOf`. */
  buckets: [number, number, number, number];
  /** Date of the oldest unpaid amount. */
  oldest: Date | null;
  oldestDays: number;
};

export const BUCKET_LABELS = ["0–30 days", "31–60 days", "61–90 days", "Over 90 days"] as const;

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * How old the balance of an account is: payments settle the oldest bills
 * first (FIFO), and what is left is aged by its own date. Works both ways:
 * a debtor's bills are Dr, a creditor's are Cr.
 */
export function ageBalance(lines: Line[], asOf: Date): Ageing {
  // In an account book CR is money in (Dr side up).
  const moves = lines
    .map((line) => ({ date: toDate(line.date), value: line.type === "CR" ? line.amount : -line.amount }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const balance = round(moves.reduce((sum, move) => sum + move.value, 0));
  const empty: Ageing = { balance, buckets: [0, 0, 0, 0], oldest: null, oldestDays: 0 };
  if (Math.abs(balance) < 0.005) return { ...empty, balance: 0 };

  const sign = Math.sign(balance);
  let settled = moves.filter((move) => Math.sign(move.value) === -sign).reduce((sum, move) => sum + Math.abs(move.value), 0);
  const open: { date: Date; amount: number }[] = [];
  moves
    .filter((move) => Math.sign(move.value) === sign)
    .forEach((move) => {
      const amount = Math.abs(move.value);
      const used = Math.min(amount, settled);
      settled -= used;
      if (amount - used > 0.004) open.push({ date: move.date, amount: amount - used });
    });

  const buckets: Ageing["buckets"] = [0, 0, 0, 0];
  const end = dayjs(asOf).startOf("day");
  open.forEach((item) => {
    const days = Math.max(0, end.diff(dayjs(item.date).startOf("day"), "day"));
    const at = days <= 30 ? 0 : days <= 60 ? 1 : days <= 90 ? 2 : 3;
    buckets[at] = round(buckets[at] + item.amount);
  });
  const oldest = open[0]?.date ?? null;
  return {
    balance,
    buckets,
    oldest,
    oldestDays: oldest ? Math.max(0, end.diff(dayjs(oldest).startOf("day"), "day")) : 0,
  };
}

/** Indian mobile for wa.me: 10 digits become 91XXXXXXXXXX; anything else is dropped. */
export function whatsappNumber(phone?: string | null): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (/^[6-9]\d{9}$/.test(digits)) return "91" + digits;
  if (/^0[6-9]\d{9}$/.test(digits)) return "91" + digits.slice(1);
  if (/^91[6-9]\d{9}$/.test(digits)) return digits;
  return null;
}

export function reminderText(options: {
  party: string;
  company: string;
  amount: string;
  since: Date | null;
}) {
  const since = options.since ? ` (oldest from ${dayjs(options.since).format("DD MMM YYYY")})` : "";
  return (
    `Namaste ${options.party},\n\n` +
    `As per our books, ${options.amount} is due from you${since}. ` +
    `Kindly pay at the earliest. If already paid, please share the details.\n\n` +
    `Thank you,\n${options.company}`
  );
}

export function whatsappLink(phone: string | null | undefined, text: string) {
  const number = whatsappNumber(phone);
  return `https://wa.me/${number ?? ""}?text=${encodeURIComponent(text)}`;
}

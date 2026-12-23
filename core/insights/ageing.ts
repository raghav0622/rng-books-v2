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
  /** Still unpaid, by age in days on `asOf`: 0–30, 31–60, 61–90, over 90. */
  buckets: [number, number, number, number];
  /** Date of the oldest unpaid amount. */
  oldest: Date | null;
  oldestDays: number;
};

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

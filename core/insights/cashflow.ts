import { GroupKind, bookKind } from "./classify";

type Line = {
  type: "CR" | "DR";
  amount: number;
  transacionCategory?: string;
  primaryBook?: string;
  secondaryBook?: string | null;
};

type Book = { id: string; name: string; group: string; balance: number; transactions: Line[] };
type GroupLike = { id: string; name: string; group?: string };

export type FlowRow = { name: string; in: number; out: number };
export type FlowSection = { title: string; rows: FlowRow[]; net: number };
export type CashFlow = { opening: number; sections: FlowSection[]; closing: number };

const round = (value: number) => Math.round(value * 100) / 100;

const CASH: GroupKind[] = ["cash", "bank", "od"];
const INVESTING: GroupKind[] = ["fixed", "investments", "deposits", "loans-given"];
const FINANCING: GroupKind[] = ["loans-taken", "drawings"];

/**
 * Where the money in cash and bank came from and went, the year so far:
 * day-to-day (operating), assets bought or sold (investing), and loans and
 * drawings (financing). Moves between your own cash and bank are left out.
 */
export function cashFlow(accounts: Book[], ledgers: Book[], groups: GroupLike[]): CashFlow {
  const all = [...accounts, ...ledgers];
  const byId = new Map(all.map((book) => [book.id, book]));
  const groupName = new Map(groups.map((group) => [group.id, group.name]));
  const cash = accounts.filter((book) => CASH.includes(bookKind(book, groups)));
  const cashIds = new Set(cash.map((book) => book.id));

  const sections = new Map<string, Map<string, FlowRow>>([
    ["Day-to-day (operating)", new Map()],
    ["Assets and investments (investing)", new Map()],
    ["Loans and drawings (financing)", new Map()],
  ]);
  let opening = 0;

  cash.forEach((book) =>
    book.transactions.forEach((line) => {
      // In an account book CR is money in.
      const value = line.type === "CR" ? line.amount : -line.amount;
      if ((line.transacionCategory ?? "simple") === "open") {
        opening += value;
        return;
      }
      if ((line.transacionCategory ?? "simple") !== "simple") return;
      const otherId = line.primaryBook === book.id ? line.secondaryBook : line.primaryBook;
      if (otherId && cashIds.has(otherId)) return;
      const other = otherId ? byId.get(otherId) : undefined;
      const kind = other ? bookKind(other, groups) : "other";
      const title = INVESTING.includes(kind)
        ? "Assets and investments (investing)"
        : FINANCING.includes(kind)
          ? "Loans and drawings (financing)"
          : "Day-to-day (operating)";
      const name = other ? groupName.get(other.group) ?? other.name : "Other";
      const rows = sections.get(title)!;
      const row = rows.get(name) ?? { name, in: 0, out: 0 };
      if (value > 0) row.in += value;
      else row.out -= value;
      rows.set(name, row);
    })
  );

  const result: FlowSection[] = Array.from(sections.entries())
    .map(([title, rows]) => {
      const list = Array.from(rows.values())
        .map((row) => ({ ...row, in: round(row.in), out: round(row.out) }))
        .sort((a, b) => b.in + b.out - (a.in + a.out));
      return { title, rows: list, net: round(list.reduce((sum, row) => sum + row.in - row.out, 0)) };
    })
    .filter((section) => section.rows.length);
  opening = round(opening);
  return {
    opening,
    sections: result,
    closing: round(opening + result.reduce((sum, section) => sum + section.net, 0)),
  };
}

export type SpendRow = { id: string; name: string; amount: number };

/** The ledgers that took the most money (expenses and drawings), biggest first. */
export function topSpends(ledgers: Book[], groups: GroupLike[], count = 5): { top: SpendRow[]; rest: number; total: number } {
  const spends = ledgers
    .filter((book) => {
      const kind = bookKind(book, groups);
      return kind === "expense" || kind === "drawings";
    })
    .map((book) => ({
      id: book.id,
      name: book.name,
      // Ledger lines: DR is the expense side.
      amount: round(
        book.transactions.reduce(
          (sum, line) =>
            (line.transacionCategory ?? "simple") === "simple" ? sum + (line.type === "DR" ? line.amount : -line.amount) : sum,
          0
        )
      ),
    }))
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const total = round(spends.reduce((sum, row) => sum + row.amount, 0));
  const top = spends.slice(0, count);
  return { top, rest: round(total - top.reduce((sum, row) => sum + row.amount, 0)), total };
}

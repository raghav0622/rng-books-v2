import type { Group } from "../group/_schema";
import { groupedSide } from "../report/statementGroups";
import { type BookKind, crThenDr } from "../utils/drcr";
import { groupsThenBooks } from "../utils/sortOrder";
import type { Book } from "../voucher/_schema";

export type StatementItem = Book | Group;
/** Old name, still used by the on-screen statement. */
export type WatchBookOrGroup = StatementItem;
/** One entry of the books in a summary; `amount` is what it adds to its head (minus: takes away). */
export type HeadEntry = { date: Date; side: "Dr" | "Cr"; book: string; other: string; amount: number; narration: string };
/**
 * `level`: a group's heading (its subtotal is not added again) or a book under one.
 * `entries`: what a summary's amount is made of, by date.
 */
export type Line = { name: string; balance: number; bold?: boolean; level?: "group" | "item"; entries?: HeadEntry[]; /** Which book or group it is. */ book?: string; group?: string };

/** Books of a statement: groups shown "as one total line" stay whole, others open up. */
export function flatten(payload: StatementItem[]): StatementItem[] {
  const out: StatementItem[] = [];
  (payload || []).forEach((w) => {
    if (!w) return;
    if (w.recordType !== "group" || (w as Group).summarize) out.push(w);
    else out.push(...flatten(((w as Group).watch ?? []) as StatementItem[]));
  });
  return out;
}

type SidesOf = {
  /** Of the books in it. It says which side is which: Cr is on the left. */
  kind: BookKind;
  extra?: Line[];
  /** For when there is more on the plus side, and for when there is less. */
  crForwardLabel: string;
  drForwardLabel: string;
  net?: boolean;
};

/**
 * Both sides of a T-statement, same arithmetic as the on-screen one: what is
 * minus on one, what is plus on the other. The side that falls short gets the
 * balancing line (Surplus / Short, or the Capital transfer), unless `net` is
 * set (group summaries show a net balance instead).
 */
export function statementSides(watch: StatementItem[], options: SidesOf) {
  const { kind, extra = [], crForwardLabel, drForwardLabel, net } = options;
  const books = groupsThenBooks(flatten(watch));
  const toLine = (b: StatementItem): Line => ({ name: b.name, balance: b.balance, bold: b.recordType === "group" });
  const plus: Line[] = [...extra.filter((l) => l.balance > 0), ...books.filter((b) => b.balance >= 0).map(toLine)];
  const minus: Line[] = [...extra.filter((l) => l.balance < 0), ...books.filter((b) => b.balance < 0).map(toLine)];
  const difference = plus.reduce((s, l) => s + l.balance, 0) + minus.reduce((s, l) => s + l.balance, 0);
  if (!net && difference > 0) minus.push({ name: crForwardLabel, balance: -difference, bold: true });
  if (!net && difference < 0) plus.push({ name: drForwardLabel, balance: -difference, bold: true });
  const [left, right] = crThenDr(minus, plus, kind);
  const leftTotal = Math.abs(left.reduce((s, l) => s + l.balance, 0));
  const rightTotal = Math.abs(right.reduce((s, l) => s + l.balance, 0));
  return {
    left,
    right,
    difference,
    leftTotal,
    rightTotal,
    total: Math.max(leftTotal, rightTotal),
    rows: Math.max(left.length, right.length),
  };
}

/**
 * The same T-statement as the Statements page shows: books under their group's
 * heading and subtotal. Books with nothing in them are left out. `force` also
 * opens groups shown as one total line (a group's own statement).
 */
export function groupedStatementSides(watch: StatementItem[], options: SidesOf & { force?: boolean }) {
  const { kind, extra = [], crForwardLabel, drForwardLabel, net, force } = options;
  const some = (line: { balance: number }) => Math.abs(line.balance) > 0.004;
  const which = ({ id, recordType }: StatementItem) => (recordType === "group" ? { group: id } : { book: id });
  const linesOf = (side: "cr" | "dr"): Line[] => [
    ...extra.filter((l) => some(l) && (side === "cr" ? l.balance > 0 : l.balance < 0)),
    ...groupedSide(watch, side, force).flatMap((section): Line[] => {
      if (section.type === "line") {
        const { name, balance, recordType } = section.item;
        return some(section.item) ? [{ name, balance, bold: recordType === "group", ...which(section.item) }] : [];
      }
      const items = section.items.filter(some);
      if (!items.length) return [];
      return [
        { name: section.group.name, balance: section.total, level: "group", group: section.group.id },
        ...items.map((item): Line => ({ name: item.name, balance: item.balance, level: "item", ...which(item) })),
      ];
    }),
  ];
  const sum = (lines: Line[]) => lines.reduce((total, l) => (l.level === "group" ? total : total + l.balance), 0);
  const plus = linesOf("cr");
  const minus = linesOf("dr");
  const difference = sum(plus) + sum(minus);
  if (!net && difference > 0.004) minus.push({ name: crForwardLabel, balance: -difference, bold: true });
  if (!net && difference < -0.004) plus.push({ name: drForwardLabel, balance: -difference, bold: true });
  const [left, right] = crThenDr(minus, plus, kind);
  return { left, right, difference, leftTotal: Math.abs(sum(left)), rightTotal: Math.abs(sum(right)) };
}

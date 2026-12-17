import type { Group } from "../group/_schema";
import { groupsThenBooks } from "../utils/sortOrder";
import type { Book } from "../voucher/_schema";

export type StatementItem = Book | Group;
/** Old name, still used by the on-screen statement. */
export type WatchBookOrGroup = StatementItem;
export type Line = { name: string; balance: number; bold?: boolean };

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

/**
 * Both sides of a T-statement, same arithmetic as the on-screen one:
 * negative balances on the left, positive on the right. The side that falls
 * short gets the balancing line (Surplus / Short, or the Capital transfer),
 * unless `net` is set (group summaries show a net balance instead).
 */
export function statementSides(
  watch: StatementItem[],
  options: { extra?: Line[]; crForwardLabel: string; drForwardLabel: string; net?: boolean }
) {
  const { extra = [], crForwardLabel, drForwardLabel, net } = options;
  const books = groupsThenBooks(flatten(watch));
  const toLine = (b: StatementItem): Line => ({ name: b.name, balance: b.balance, bold: b.recordType === "group" });
  const right: Line[] = [...extra.filter((l) => l.balance > 0), ...books.filter((b) => b.balance >= 0).map(toLine)];
  const left: Line[] = [...extra.filter((l) => l.balance < 0), ...books.filter((b) => b.balance < 0).map(toLine)];
  const difference = right.reduce((s, l) => s + l.balance, 0) + left.reduce((s, l) => s + l.balance, 0);
  if (!net && difference > 0) left.push({ name: crForwardLabel, balance: -difference, bold: true });
  if (!net && difference < 0) right.push({ name: drForwardLabel, balance: -difference, bold: true });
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

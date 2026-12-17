import type { Group } from "../group/_schema";
import { alphabetical, groupsThenBooks } from "../utils/sortOrder";
import type { Book } from "../voucher/_schema";

export type StatementItem = Book | Group;
export type StatementSide = "cr" | "dr";

/** One block of a statement side: a loose line, or a group heading with its lines under it. */
export type StatementSection =
  | { type: "line"; item: StatementItem }
  | { type: "group"; group: Group; total: number; items: StatementItem[] };

const onSide = (balance: number, side: StatementSide) => (side === "cr" ? balance >= 0 : balance < 0);

/** Lines inside a group: books, and sub-groups shown "as one total line"; other sub-groups open up. */
function linesOf(watch: StatementItem[], force: boolean): StatementItem[] {
  const out: StatementItem[] = [];
  (watch ?? []).forEach((w) => {
    if (!w) return;
    if (w.recordType === "group" && (force || !(w as Group).summarize)) {
      out.push(...linesOf(((w as Group).watch ?? []) as StatementItem[], force));
    } else {
      out.push(w);
    }
  });
  return out;
}

/**
 * Books of one statement side, grouped under their top-level group (like a
 * Tally Balance Sheet). Each group shows only its books on this side and the
 * subtotal of those. Groups first, then loose books, each alphabetical.
 */
export function groupedSide(watch: StatementItem[], side: StatementSide, force = false): StatementSection[] {
  const groups: StatementSection[] = [];
  const loose: StatementItem[] = [];
  (watch ?? []).forEach((w) => {
    if (!w) return;
    if (w.recordType === "group" && (force || !(w as Group).summarize)) {
      const items = groupsThenBooks(linesOf(((w as Group).watch ?? []) as StatementItem[], force).filter((i) => onSide(i.balance, side)));
      if (items.length) {
        groups.push({ type: "group", group: w as Group, total: items.reduce((s, i) => s + i.balance, 0), items });
      }
    } else if (onSide(w.balance, side)) {
      loose.push(w);
    }
  });
  const sortedGroups = alphabetical(groups.map((g) => ({ ...g, name: (g as { group: Group }).group.name }))).map(
    ({ name: _name, ...g }) => g as StatementSection
  );
  return [...sortedGroups, ...groupsThenBooks(loose).map((item) => ({ type: "line" as const, item }))];
}

/** Every line of a side, in display order (for totals). */
export function sectionLines(sections: StatementSection[]): StatementItem[] {
  return sections.flatMap((s) => (s.type === "line" ? [s.item] : s.items));
}

/** Rows on screen: a heading counts as one row. */
export function sectionRowCount(sections: StatementSection[]): number {
  return sections.reduce((n, s) => n + (s.type === "line" ? 1 : 1 + s.items.length), 0);
}

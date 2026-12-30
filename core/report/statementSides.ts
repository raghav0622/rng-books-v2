import type { Group } from "../group/_schema";
import { groupedSide, sectionLines, type StatementItem, type StatementSection } from "./statementGroups";

/** A line that is no book: the capital, or what is carried to another statement. */
export type StatementLine = { name: string; balance: number };
export type StatementHalf = { sections: StatementSection[]; extra: StatementLine[]; forward?: StatementLine; total: number };

const paisa = (value: number) => Math.round(value * 100) / 100 || 0;
const sumOf = (lines: { balance: number }[]) => paisa(lines.reduce((sum, line) => sum + (line.balance || 0), 0));

/**
 * A statement's two sides, as a ledger names them: `dr` is all that is minus,
 * `cr` all that is plus. In a statement of accounts it is the other way round,
 * see `crThenDr`. What one has more is carried to the other under the name
 * `forward` gives it, so both come to the same `total`; a statement without
 * such a line says the difference alone, as `net`.
 */
export function statementSides({ watch, extra = [], forward, allBooks }: {
  watch: StatementItem[];
  extra?: StatementLine[];
  /** For when there is more on the positive side, and for when there is less. */
  forward?: { more: string; less: string };
  /** Open groups up that are elsewhere one line. */
  allBooks?: boolean;
}) {
  const half = (side: "dr" | "cr"): StatementHalf => {
    const sections = groupedSide(watch, side, !!allBooks);
    const own = extra.filter((line) => (side === "cr" ? line.balance > 0 : line.balance < 0));
    return { sections, extra: own, total: sumOf([...own, ...sectionLines(sections)]) };
  };
  const dr = half("dr");
  const cr = half("cr");
  const net = paisa(dr.total + cr.total);
  if (forward && net > 0) dr.forward = { name: forward.more, balance: -net };
  if (forward && net < 0) cr.forward = { name: forward.less, balance: -net };
  return { dr, cr, net, total: Math.max(cr.total, -dr.total) };
}

/** How the capital came to what it is: the opening, what was earned on it, and what was spent or drawn. */
export const capitalSteps = (opening: number, account: { dr: StatementHalf; cr: StatementHalf }) => ({
  opening,
  earned: paisa(account.cr.total - Math.max(0, opening)),
  spent: paisa(account.dr.total - Math.min(0, opening)),
});

/** What a group's own statement shows in its one colour: its books on both sides. */
export const groupSides = (group: Group) => statementSides({ watch: [group as unknown as StatementItem], allBooks: true });

import { type Group, BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, statementWatch } from "../group/_schema";
import { alphabetical } from "../utils/sortOrder";
import type { Report } from "./config";
import { textWidth } from "./letters";
import { C, COLUMN, FULL, PAD, type R, type S, SIZE, amount, baseIn, ground, partTitle, sideColor, sided, some, strip, titles } from "./look";
import type { Part } from "./pages";
import { type StatementItem, type Line, flatten, groupedStatementSides } from "./statementLines";
import { type Cell, figuresRow, gridRows, headRow, totalRow } from "./table";

/** How large a statement is made where its page has room, and how small to go on one page. */
const LARGEST = 1.4;
const SMALLEST = 0.9;

/** A group's own books and the groups in it. */
const inside = ({ fy }: Report, group: Group) => {
  const byId = new Map<string, StatementItem>([...fy.accounts, ...fy.ledgers, ...fy.groups].map((item) => [item.id, item as StatementItem]));
  return (group.watch ?? []).map((item) => byId.get(item.id)).filter(Boolean) as StatementItem[];
};

/** A group's heading has the colour of the group, its books are set in under it. */
function cellsOf(report: Report, lines: Line[], size: number): Cell[] {
  const outer = lines.filter((line) => line.level !== "item").map((line) => textWidth(amount(line.balance), size, true));
  const inset = lines.some((line) => line.level === "item") ? Math.max(0, ...outer) + size : 0;
  return lines.map((line) => ({
    name: line.name,
    value: line.balance,
    ...(line.level === "item" ? { indent: size, inset, quiet: true } : { bold: line.level === "group" || line.bold }),
    ground: line.level === "group" ? report.colours.get(line.group!)?.c : undefined,
    to: line.book ? ["book-" + line.book, "summary-" + line.book] : line.group ? ["group-" + line.group, line.group] : undefined,
  }));
}

type Statement = {
  id: string;
  title: string;
  watch: StatementItem[];
  extra: Line[];
  heads: [string, string];
  forward: { crForwardLabel: string; drForwardLabel: string };
  figures?: { label: string; value: string; color?: string }[];
};

/** Both sides of the Balance Sheet or the Capital A/c. */
function statement(report: Report, { id, title, watch, extra, heads, forward, figures }: Statement, scale: number): S[] {
  const size = SIZE * scale;
  const { left, right, leftTotal, rightTotal } = groupedStatementSides(watch, { extra, ...forward });
  const head = headRow(heads.map((text) => ({ text, right: "Amount ₹" })), { width: FULL, size: size * 0.92, strong: 1 });
  const rows = gridRows([cellsOf(report, left, size), cellsOf(report, right, size)], { width: FULL, size, strong: 1, head, has: report.pageOf });
  rows.push(
    totalRow(
      [
        { label: "Total", value: amount(leftTotal), from: 0, to: 1 },
        { label: "Total", value: amount(rightTotal), from: 1, to: 2 },
      ],
      { width: FULL, count: 2, size: size * 1.06, strong: 1, head }
    )
  );
  const top = figures ? [figuresRow(figures, FULL, size), strip(size, null)] : [];
  return [{ ...titles({ id, title }), rows: [...top, ...rows] }];
}

/** The lines in two halves; a group in it is not cut. */
function halves(lines: Line[]): Line[][] {
  const cuts = lines.map((_, at) => at).filter((at) => at && lines[at].level !== "item");
  const cut = cuts.length ? cuts.reduce((best, at) => (Math.abs(at - lines.length / 2) <= Math.abs(best - lines.length / 2) ? at : best)) : lines.length;
  return [lines.slice(0, cut), lines.slice(cut)];
}

/** One group with every book in it: as wide as a column, or over the whole page with its books in two columns. */
function groupCard(report: Report, group: Group, scale: number, over = false): S {
  const width = over ? FULL : COLUMN;
  const size = SIZE * scale;
  const kind = group.type === "Account" ? "account" : "ledger";
  const { left, right, difference } = groupedStatementSides(inside(report, group), { crForwardLabel: "", drForwardLabel: "", net: true, force: true });
  const colour = report.colours.get(group.id);
  const heading = (note: string): R => {
    const height = size * 2;
    const base = baseIn(0, height, size * 1.12);
    return strip(
      height,
      (pen, x, y) => {
        if (colour) ground(pen, colour, x, y, width, height);
        pen.text(group.name, x + PAD, y + base, size * 1.12, { bold: true, color: C.ink });
        pen.text(note, x + width - PAD, y + base, size * 0.86, { color: C.text, to: "right" });
        pen.line(x, y + height, x + width, y + height, C.edge, 0.6);
      },
      { box: true, mark: note === "continued" ? undefined : { id: "group-" + group.id, name: group.name, under: kind === "account" ? "balance-sheet" : "capital-account" } }
    );
  };
  // A positive balance is Dr in an account and Cr in a ledger.
  const sides = [
    { side: kind === "account" ? "Dr" : "Cr", lines: right },
    { side: kind === "account" ? "Cr" : "Dr", lines: left },
  ].filter(({ lines }) => lines.length);
  const table = (columns: { side?: string; lines: Line[] }[]) => [
    ...(columns[0].side ? [headRow(columns.map(({ side, lines }) => ({ text: side!, right: amount(lines.reduce((sum, line) => (line.level === "group" ? sum : sum + line.balance), 0)) })), { width, size: size * 0.86, strong: 1 })] : []),
    ...gridRows(columns.map(({ lines }) => cellsOf(report, lines, size)), { width, size, strong: columns[0].side ? 1 : undefined, has: report.pageOf }),
  ];
  const rows = sides.length < 2 ? table((over ? halves(sides[0].lines) : [sides[0].lines]).map((lines) => ({ lines }))) : over ? table(sides) : sides.flatMap((side) => table([side]));
  const books = right.concat(left).filter((line) => line.book).length;
  return {
    title: heading(`${books} ${books === 1 ? "book" : "books"}`),
    again: heading("continued"),
    rows,
    foot: totalRow([{ label: "Net balance", value: sided(difference, kind), color: sideColor(difference), from: 0, to: 1 }], { width, count: 1, size }),
    keep: true,
  };
}

/** Groups that stand as one line on a statement; one whose books are all nil has nothing to show. */
export const shownGroups = (report: Report) =>
  report.config.summaries
    ? (alphabetical(report.fy.groups.filter((group) => group.summarize && flatten(inside(report, group)).some((item) => some(item.balance || 0)))) as Group[])
    : [];

/** The Balance Sheet and the Capital A/c, each on a page of its own with its groups below it. */
export function statementParts(report: Report): Part[] {
  const { fy, config } = report;
  const assets = fy.accounts.filter((book) => book.balance > 0).reduce((sum, book) => sum + book.balance, 0);
  const liabilities = fy.accounts.filter((book) => book.balance < 0).reduce((sum, book) => sum + book.balance, 0);
  const groups = shownGroups(report);
  const parts: [Group["type"], Statement][] = [
    [
      "Account",
      {
        id: "balance-sheet",
        title: "Balance Sheet",
        watch: statementWatch(fy.groups, BALANCE_SHEET_GROUP_ID) as StatementItem[],
        extra: [{ name: "Capital A/c", balance: -fy.capitalCarryFoward, bold: true, group: CAPITAL_ACCOUNT_GROUP_ID }],
        heads: ["Liabilities", "Assets"],
        forward: { crForwardLabel: "Surplus", drForwardLabel: "Short" },
        figures: [
          { label: "Total assets", value: sided(assets, "account"), color: C.green },
          { label: "Outside liabilities", value: sided(liabilities, "account"), color: C.red },
          { label: "Opening capital", value: sided(fy.capitalBackForward, "ledger"), color: sideColor(fy.capitalBackForward) },
          { label: "Closing capital", value: sided(fy.capitalCarryFoward, "ledger"), color: sideColor(fy.capitalCarryFoward) },
        ],
      },
    ],
    [
      "Ledger",
      {
        id: "capital-account",
        title: "Capital A/c",
        watch: statementWatch(fy.groups, CAPITAL_ACCOUNT_GROUP_ID) as StatementItem[],
        extra: [{ name: "Opening capital", balance: fy.capitalBackForward, bold: true }],
        heads: ["Dr: drawings and losses", "Cr: capital and income"],
        forward: { crForwardLabel: "Trf. to Balance Sheet", drForwardLabel: "Trf. to Balance Sheet (deficit)" },
      },
    ],
  ];
  const made = parts.map(([type, props]) => {
    const own = groups.filter((group) => group.type === type);
    return (scale: number): Part[] => [
      ...(config.statements ? [{ sections: statement(report, props, scale) }] : []),
      {
        columns: own.length > 1 ? 2 : 1,
        gap: 9,
        heading: { title: partTitle({ title: `Groups of the ${props.title}`, note: config.statements ? "one line above, every book here" : "", size: 11 * Math.min(scale, 1.2) }) },
        sections: own.map((group) => groupCard(report, group, scale, own.length === 1)),
      },
    ];
  });
  if (!config.statements && !groups.length) return [];
  const fit = (make: (scale: number) => Part[]): Part => ({ fit: { least: SMALLEST, most: LARGEST, make } });
  const [sheet, capital] = made;
  // Each has a page of its own, but two short ones do not take two half empty ones.
  return [
    {
      choose: (pages) => {
        const both = fit((scale) => [...sheet(scale), ...capital(scale)]);
        return !config.statements || pages([both]) === 1 ? [both] : [fit(sheet), { ...fit(capital), newPage: true }];
      },
    },
  ];
}

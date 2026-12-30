import { type Group, BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, statementWatch } from "../group/_schema";
import type { BookKind } from "../utils/drcr";
import { alphabetical } from "../utils/sortOrder";
import type { Report } from "./config";
import { textWidth, wrapRuns } from "./letters";
import { C, COLUMN, FULL, LEADING, PAD, PAGE_HEIGHT, type R, type S, SIZE, amount, baseIn, ground, partTitle, putLines, sideColor, sided, some, strip, titles } from "./look";
import { GAP, sectionHeight, sum } from "./pageFill";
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
  kind: BookKind;
  watch: StatementItem[];
  extra: Line[];
  heads: [string, string];
  forward: { crForwardLabel: string; drForwardLabel: string };
  figures?: { label: string; value: string; color?: string }[];
};

/** Both sides of the Balance Sheet or the Capital A/c. */
function statement(report: Report, { id, title, kind, watch, extra, heads, forward, figures }: Statement, scale: number): S[] {
  const size = SIZE * scale;
  const { left, right, leftTotal, rightTotal } = groupedStatementSides(watch, { kind, extra, ...forward });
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
  return [lines.slice(0, cut), lines.slice(cut)].filter((half) => half.length);
}

const kindOf = (group: Group): BookKind => (group.type === "Account" ? "account" : "ledger");
/** What a group's books come to on both sides, Cr on the left and Dr on the right as in the statement above it. */
const sidesOf = (report: Report, group: Group) => groupedStatementSides(inside(report, group), { kind: kindOf(group), crForwardLabel: "", drForwardLabel: "", net: true, force: true });

/** Two groups beside each other are no higher than this: they stay whole. */
const SHORT = PAGE_HEIGHT / 4;
/** The names of a group's two sides. */
const SIDES = { account: ["Liabilities (Cr)", "Assets (Dr)"], ledger: ["Cr", "Dr"] };
/** From here on a side with far more books than the other has them in two lists: one would leave half the page empty. */
const LONG = 24;
/** A group is carried on over the page rather than leave more than this empty. */
const EMPTY = PAGE_HEIGHT / 3;

/**
 * One group with every book in it. Its two sides stand beside each other over
 * the whole page, never one over the other. Books of one side only are as wide
 * as a column, or `over` the page in two lists.
 */
function groupCard(report: Report, group: Group, scale: number, over: boolean): S {
  const size = SIZE * scale;
  const kind = kindOf(group);
  const { left, right, leftTotal, rightTotal, difference } = sidesOf(report, group);
  const both = left.length > 0 && right.length > 0;
  const width = both || over ? FULL : COLUMN;
  const colour = report.colours.get(group.id);
  const heading = (note: string): R => {
    const large = size * 1.12;
    const name = wrapRuns([{ text: group.name, bold: true, color: C.ink }], large, width - PAD * 2 - textWidth(note, size * 0.86) - size);
    const base = baseIn(0, size * 2, large);
    const height = size * 2 + (name.length - 1) * large * LEADING;
    return strip(
      height,
      (pen, x, y) => {
        if (colour) ground(pen, colour, x, y, width, height);
        putLines(pen, name, x + PAD, y + base, large);
        pen.text(note, x + width - PAD, y + base, size * 0.86, { color: C.text, to: "right" });
        pen.line(x, y + height, x + width, y + height, C.edge, 0.6);
      },
      { box: true, mark: note === "continued" ? undefined : { id: "group-" + group.id, name: group.name, under: kind === "account" ? "balance-sheet" : "capital-account" } }
    );
  };
  /** Lists of books beside each other, with a strong line between those of the left side and those of the right. */
  const table = (lefts: Line[][], rights: Line[][]): R[] => {
    const lists = [...lefts, ...rights];
    const strong = both ? lefts.length : undefined;
    const head = both ? headRow(lists.map((_, at) => ({ text: at === 0 ? SIDES[kind][0] : at === strong ? SIDES[kind][1] : "", right: "Amount ₹" })), { width, size: size * 0.86, strong }) : undefined;
    const rows = gridRows(lists.map((lines) => cellsOf(report, lines, size)), { width, size, strong, head, has: report.pageOf });
    // One amount on each side is its own total.
    if (both && left.length + right.length > 2) {
      const totals = [
        { label: "Total", value: amount(leftTotal), from: 0, to: lefts.length },
        { label: "Total", value: amount(rightTotal), from: lefts.length, to: lists.length },
      ];
      rows.push(totalRow(totals, { width, count: lists.length, size, strong, head }));
    }
    return rows;
  };
  let rows = both ? table([left], [right]) : table(over ? halves(left.concat(right)) : [left.concat(right)], []);
  const [more, fewer] = left.length > right.length ? [left, right] : [right, left];
  if (both && more.length > Math.max(LONG, fewer.length * 2)) {
    const lower = more === left ? table(halves(left), [right]) : table([left], halves(right));
    // Not where the names would then go over many lines.
    if (sum(lower) < sum(rows) * 0.75) rows = lower;
  }
  const books = left.concat(right).filter((line) => line.book).length;
  return {
    title: heading(`${books} ${books === 1 ? "book" : "books"}`),
    again: heading("continued"),
    rows,
    foot: totalRow([{ label: "Net balance", value: sided(difference, kind), color: sideColor(difference), from: 0, to: 1 }], { width, count: 1, size }),
    keep: over ? EMPTY : true,
  };
}

/**
 * The groups in their order, each over the whole page. Two that have books on
 * one side only stand beside each other where that takes less paper, what stays
 * empty under the shorter one counted in.
 */
function groupParts(report: Report, groups: Group[], scale: number): Part[] {
  const parts: Part[] = [];
  const oneSided = (group?: Group) => {
    const { left, right } = group ? sidesOf(report, group) : { left: [], right: [] };
    return !left.length !== !right.length;
  };
  for (let at = 0; at < groups.length; at += 1) {
    const over = groupCard(report, groups[at], scale, true);
    if (oneSided(groups[at]) && oneSided(groups[at + 1])) {
      const two = [groups[at], groups[at + 1]].map((group) => groupCard(report, group, scale, false));
      const [one, other] = two.map(sectionHeight);
      const most = Math.max(one, other);
      if (most <= SHORT && most + Math.abs(one - other) / 2 < sectionHeight(over) + GAP + sectionHeight(groupCard(report, groups[at + 1], scale, true))) {
        parts.push({ columns: 2, sections: two });
        at += 1;
        continue;
      }
    }
    parts.push({ columns: 1, sections: [over] });
  }
  return parts;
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
        kind: "account",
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
        kind: "ledger",
        watch: statementWatch(fy.groups, CAPITAL_ACCOUNT_GROUP_ID) as StatementItem[],
        extra: [{ name: "Opening capital", balance: fy.capitalBackForward, bold: true }],
        heads: ["Cr: capital and income", "Dr: drawings and losses"],
        forward: { crForwardLabel: "Trf. to Balance Sheet", drForwardLabel: "Trf. to Balance Sheet (deficit)" },
      },
    ],
  ];
  const groupsTitle = (title: string, scale: number) => partTitle({ title: `Groups of the ${title}`, note: config.statements ? "one line above, every book here" : "", size: 11 * Math.min(scale, 1.2) });
  const made = parts.map(([type, props]) => {
    const own = groups.filter((group) => group.type === type);
    return (scale: number): Part[] => [
      ...(config.statements ? [{ sections: statement(report, props, scale) }] : []),
      ...groupParts(report, own, scale).map((part, at) => (at ? part : { ...part, heading: { title: groupsTitle(props.title, scale) } })),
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

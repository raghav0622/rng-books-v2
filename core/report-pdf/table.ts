import { type Run, textWidth, wrapRuns } from "./letters";
import { C, EDGE, HAIR, PAD, type R, SIZE, SMALL, amount, baseIn, firstBase, outlined, putLines, rowHeight, ruleOff, strip, underline } from "./look";
import { GREEN_BAR, RED_BAR } from "../theme/tokens";
import type { Draw, Pen } from "./pen";

export type Cell = {
  name: string;
  value?: number;
  bold?: boolean;
  quiet?: boolean;
  /** The colour it lies on. */
  ground?: string;
  /** How far the name is set in. */
  indent?: number;
  /** How far the amount stands from the edge: that of a group's book, inside the subtotals. */
  inset?: number;
  /** The marks a press on it can lead to: the first of them that is in this report. */
  to?: string[];
};

type Grid = {
  width: number;
  size?: number;
  /** A strong line stands after so many columns: between Dr and Cr. */
  strong?: number;
  head?: R;
  /** Tells whether a mark is in this report. */
  has?: (id: string) => unknown;
};

/** The upright lines between the columns of a table. */
export function dividers(pen: Pen, x: number, y: number, height: number, width: number, columns: number, strong?: number) {
  for (let at = 1; at < columns; at += 1) {
    const line = x + (width / columns) * at;
    pen.line(line, y, line, y + height, at === strong ? C.edge : C.line, at === strong ? EDGE : HAIR);
  }
}

/** Names with their amounts in columns beside each other, all lines of a row at one height. */
export function gridRows(columns: Cell[][], { width, size = SIZE, strong, head, has }: Grid): R[] {
  const wide = width / columns.length;
  const count = Math.max(...columns.map((cells) => cells.length));
  return Array.from({ length: count }, (_, row) => {
    const cells = columns.map((column) => column[row]);
    const names = cells.map((cell) => {
      if (!cell) return [];
      const value = cell.value === undefined ? 0 : textWidth(amount(cell.value), size, cell.bold) + size * 0.7;
      const color = cell.bold ? C.ink : cell.quiet ? C.text : C.ink;
      return wrapRuns([{ text: cell.name, bold: cell.bold, color }], size, wide - PAD * 2 - (cell.indent ?? 0) - (cell.inset ?? 0) - value);
    });
    const height = rowHeight(Math.max(1, ...names.map((lines) => lines.length)), size);
    const draw: Draw = (pen, x, y) => {
      cells.forEach((cell, at) => {
        if (!cell) return;
        const left = x + wide * at;
        const base = firstBase(y, size);
        if (cell.ground) pen.box(left, y, wide, height, { fill: cell.ground });
        else if (row < columns[at].length - 1) underline(pen, left, y + height, wide);
        putLines(pen, names[at], left + PAD + (cell.indent ?? 0), base, size);
        if (cell.value !== undefined) pen.text(amount(cell.value), left + wide - PAD - (cell.inset ?? 0), base, size, { bold: cell.bold, color: cell.bold ? C.ink : C.text, to: "right" });
        const to = has && cell.to?.find(has);
        if (to) pen.link(left, y, wide, height, to);
      });
      dividers(pen, x, y, height, width, columns.length, strong);
    };
    return strip(height, draw, { head, box: true });
  });
}

/** The names of the sides or columns, on a light ground. */
export function headRow(columns: { text: string; right?: string; from?: number }[], { width, size = SMALL, count = columns.length, strong }: { width: number; size?: number; count?: number; strong?: number }): R {
  const height = size * 1.75;
  return strip(
    height,
    (pen, x, y) => {
      const wide = width / count;
      pen.box(x, y, width, height, { fill: C.soft });
      const base = baseIn(y, height, size);
      columns.forEach(({ text, right, from }, at) => {
        const left = x + wide * (from ?? at);
        const end = x + wide * (columns[at + 1]?.from ?? (from === undefined ? at + 1 : count));
        pen.text(text, left + PAD, base, size, { bold: true, color: C.text });
        if (right) pen.text(right, end - PAD, base, size, { color: C.muted, to: "right" });
      });
      dividers(pen, x, y, height, width, count, strong);
      pen.line(x, y + height, x + width, y + height, C.edge, HAIR);
    },
    { box: true }
  );
}

export type Total = { label: string; value: string; color?: string; /** Of all columns, where this one begins and ends. */ from: number; to: number };

/** The totals of a table, ruled off. */
export function totalRow(totals: Total[], { width, count, size = SIZE, strong, head }: { width: number; count: number; size?: number; strong?: number; head?: R }): R {
  const height = size * 2.1;
  return strip(
    height,
    (pen, x, y) => {
      const wide = width / count;
      const base = y + size * 1.32;
      totals.forEach(({ label, value, color = C.ink, from, to }) => {
        const right = x + wide * to - PAD;
        pen.text(label, x + wide * from + PAD, base, size, { bold: true, color: C.ink });
        pen.text(value, right, base, size, { bold: true, color, to: "right" });
        ruleOff(pen, right, textWidth(value, size, true), base + size * 0.28);
      });
      pen.line(x, y, x + width, y, C.edge, HAIR);
      if (strong) pen.line(x + wide * strong, y, x + wide * strong, y + height, C.edge, EDGE);
    },
    { head, box: true }
  );
}

/** Figures side by side in one outline. */
export function figuresRow(figures: { label: string; value: string; color?: string }[], width: number, size: number): R {
  const height = size * 3.4;
  return strip(height, (pen, x, y) =>
    outlined(pen, x, y, width, height, () => {
      const wide = width / figures.length;
      figures.forEach(({ label, value, color = C.ink }, at) => {
        const left = x + wide * at;
        pen.text(label, left + PAD + 1, y + size * 1.3, size * 0.86, { color: C.muted });
        pen.text(value, left + PAD + 1, y + size * 2.65, size * 1.28, { bold: true, color });
        if (at) pen.line(left, y, left, y + height, C.edge, HAIR);
      });
    })
  );
}

type Way = "in" | "out";
/** Two bars for each month on one ground line: what came in and what went out, in the order of the lines under them. */
export function monthBars(pen: Pen, months: Record<Way, number>[], x: number, y: number, width: number, height: number, order: [Way, Way] = ["in", "out"]) {
  const most = Math.max(1, ...months.map((month) => Math.max(month.in, month.out)));
  const wide = width / months.length;
  const bar = Math.min(9, wide * 0.24);
  months.forEach((month, at) => {
    const middle = x + wide * (at + 0.5);
    order.forEach((way, second) => {
      const tall = (month[way] / most) * height;
      if (tall <= 0.2) return;
      const round = Math.min(1.6, tall);
      pen.box(middle + (second ? 0.5 : -bar - 0.5), y + height - tall, bar, tall, { fill: way === "in" ? GREEN_BAR : RED_BAR, round: [round, round, 0, 0] });
    });
  });
  pen.line(x, y + height, x + width, y + height, C.edge, HAIR);
}

/** Pairs of a word and its value, one after another, on as many lines as they need. */
export function factLines(facts: [label: string, value: string, color?: string][], size: number, width: number) {
  const gap = size * 1.4;
  const lines: { x: number; label: string; value: string; color?: string; at: number }[][] = [[]];
  let used = 0;
  facts.forEach(([label, value, color]) => {
    const at = label ? textWidth(label + " ", size) : 0;
    const wide = at + textWidth(value, size, true);
    if (used && used + gap + wide > width) {
      lines.push([]);
      used = 0;
    }
    const x = used ? used + gap : 0;
    lines[lines.length - 1].push({ x, label, value, color, at });
    used = x + wide;
  });
  return lines;
}
export const putFacts = (pen: Pen, lines: ReturnType<typeof factLines>, x: number, base: number, size: number) =>
  lines.forEach((line, i) =>
    line.forEach((fact) => {
      const y = base + i * size * 1.3;
      if (fact.label) pen.text(fact.label, x + fact.x, y, size, { color: C.muted });
      pen.text(fact.value, x + fact.x + fact.at, y, size, { bold: true, color: fact.color ?? C.text });
    })
  );

/** A line of quiet words under a table. */
export function noteRow(words: string, width: number, head?: R): R {
  const lines = wrapRuns([{ text: words, color: C.muted } as Run], SMALL, width);
  return strip(rowHeight(lines.length, SMALL) + 3, (pen, x, y) => putLines(pen, lines, x, firstBase(y + 3, SMALL), SMALL), { head });
}

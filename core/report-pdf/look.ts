import type { Colour } from "../group/colours";
import { GREEN, RED, tokens } from "../theme/tokens";
import { type BookKind, drCr } from "../utils/drcr";
import { CAPITAL, type TextLine, textWidth } from "./letters";
import type { Row, Section } from "./pageFill";
import type { Draw, Look, Pen } from "./pen";

/* The look of the app on paper: stone, sand and light group colours, the same
   letters, green and red only for what goes up and down. */
export const C = {
  ink: tokens.ink,
  text: tokens.inkSoft,
  muted: tokens.muted,
  faint: tokens.faint,
  /** Between rows; a little stronger than on a screen, as printers lose it. */
  line: "#DFDAD1",
  /** Around a table and between its two sides. */
  edge: tokens.inkSoft,
  soft: tokens.soft,
  green: GREEN,
  red: RED,
};

/** A4 in points. */
export const PAGE = { width: 595.28, height: 841.89, top: 34, bottom: 30, side: 26 };
/** A little less than the page, so rounding never spills a line. */
export const PAGE_HEIGHT = PAGE.height - PAGE.top - PAGE.bottom - 1;
export const FULL = PAGE.width - PAGE.side * 2;
export const GUTTER = 12;
export const COLUMN = (FULL - GUTTER) / 2;
/** How far words stay from the edge of their table. */
export const PAD = 6;
export const EDGE = 0.9;
export const HAIR = 0.5;
export const ROUND = 5;

/** The words of all tables, small print, and the headings of tables. */
export const SIZE = 8.4;
export const SMALL = 7.3;
export const LEADING = 1.2;

export type R = Row<Draw | null>;
export type S = Section<Draw | null>;
export const strip = (h: number, node: Draw | null, extra: Partial<R> = {}): R => ({ h, node, ...extra });

/** Height of a row with so many lines of words. */
export const rowHeight = (lines: number, size = SIZE) => lines * size * LEADING + size * 0.42;
/** The line on which words of this size stand in the middle of a row. */
export const baseIn = (top: number, height: number, size: number) => top + (height + CAPITAL * size) / 2;
/** The same for the first of several lines, from the top of its row. */
export const firstBase = (top: number, size: number) => baseIn(top, rowHeight(1, size), size);

const twoPaise = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2, signDisplay: "never" });
const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0, signDisplay: "never" });
export const amount = (value: number) => twoPaise.format(value);
export const rupees = (value: number) => whole.format(Math.round(Math.abs(value)));
export const some = (value: number) => Math.abs(value) > 0.004;
export const sideColor = (value: number) => (!some(value) ? C.ink : value > 0 ? C.green : C.red);
export const sided = (value: number, kind: BookKind) => (some(value) ? `${amount(value)} ${drCr(value, kind)}` : amount(0));
export const entryCount = (count: number) => `${count} ${count === 1 ? "entry" : "entries"}`;

/** "Dr" and "Cr" are smaller than their amount, and stand under each other. */
const SIDE_SIZE = 0.8;
export const sideSlot = (size: number) => textWidth("Dr", size * SIDE_SIZE, true) + size * 0.22;
export const moneyWidth = (value: number, size: number, bold = false) => textWidth(amount(value), size, bold) + sideSlot(size);

/** An amount that ends at `right`, with its side after it. */
export function putMoney(pen: Pen, value: number, side: "Dr" | "Cr", right: number, base: number, size: number, look: Look = {}) {
  pen.text(amount(value), right - sideSlot(size), base, size, { ...look, to: "right" });
  pen.text(side, right - sideSlot(size) + size * 0.22, base, size * SIDE_SIZE, look);
}

/** The lines of a text, the first of them on `base`. */
export const putLines = (pen: Pen, lines: TextLine[], x: number, base: number, size: number, look: Look = {}) =>
  lines.forEach((line, i) =>
    line.pieces.forEach((piece) => pen.text(piece.text, x + piece.x, base + i * size * LEADING, size, { bold: piece.bold ?? look.bold, color: piece.color ?? look.color }))
  );

/** A final total is ruled off with two lines, as in a hand-kept ledger. */
export function ruleOff(pen: Pen, right: number, width: number, y: number) {
  pen.line(right - width, y, right, y, C.edge, 0.6);
  pen.line(right - width, y + 1.6, right, y + 1.6, C.edge, 0.6);
}

/** A light line under a row. */
export const underline = (pen: Pen, x: number, y: number, width: number) => pen.line(x, y, x + width, y, C.line, HAIR);

/** The strips one under another; those that are of one table stand in one outline with round corners. */
export function drawRows(pen: Pen, rows: R[], x: number, y: number, width: number) {
  let top = y;
  for (let i = 0; i < rows.length; ) {
    if (!rows[i].box) {
      rows[i].node?.(pen, x, top, width);
      top += rows[i].h;
      i += 1;
      continue;
    }
    const table: R[] = [];
    while (i < rows.length && rows[i].box) table.push(rows[i++]);
    const height = table.reduce((total, row) => total + row.h, 0);
    outlined(pen, x, top, width, height, () => {
      let at = top;
      table.forEach((row) => {
        row.node?.(pen, x, at, width);
        at += row.h;
      });
    });
    top += height;
  }
}

/** A strong line around something, which stays within it. */
export function outlined(pen: Pen, x: number, y: number, width: number, height: number, inside: () => void) {
  pen.within(x, y, width, height, ROUND, inside);
  pen.box(x, y, width, height, { edge: C.edge, thick: EDGE, round: ROUND });
}

/** The title of a part of the report, and what is said beside it. */
export function partTitle({ id, title, note, right, width = FULL, size = 17, under }: { id?: string; title: string; note?: string; right?: string; width?: number; size?: number; under?: string }): R {
  const h = size * 1.55;
  return strip(
    h,
    (pen, x, y) => {
      const base = y + size;
      pen.text(title, x, base, size, { bold: true, color: C.ink });
      if (note) pen.text(note, x + textWidth(title, size, true) + size * 0.5, base, size * 0.55, { color: C.muted });
      if (right) pen.text(right, x + width, base, size * 0.55, { bold: true, color: C.text, to: "right" });
    },
    id ? { mark: { id, name: title, under } } : {}
  );
}
/** The title, and the smaller one with which the part goes on. */
export const titles = (props: { id: string; title: string; note?: string; right?: string; under?: string }) => ({
  title: partTitle(props),
  again: partTitle({ title: props.title, note: "continued", right: props.right, size: 12 }),
});

/** The ground of a group's colour, on which its name stands. */
export const ground = (pen: Pen, colour: Colour, x: number, y: number, width: number, height: number) => pen.box(x, y, width, height, { fill: colour.c });

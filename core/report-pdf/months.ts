import { fireDate } from "@/schema-utils";
import { type Moves, monthRows, movesOf } from "../insights/flow";
import { monthsOfYear } from "../recurring/schedule";
import { byName } from "../utils/sortOrder";
import type { Report } from "./config";
import { shorten, textWidth } from "./letters";
import { C, FULL, HAIR, PAD, type R, type S, SIZE, SMALL, baseIn, rupees, sideColor, strip, titles, underline } from "./look";
import type { Part } from "./pages";
import type { Pen } from "./pen";
import { monthBars } from "./table";

const LARGEST = 1.4;
/** The least room for the names, in sizes of the letters. */
const NAMES = 10;
export const MONTHS_ID = "months";

type Head = { id: string; name: string; group: string; groupId: string; months: number[]; total: number };

/** What came or went in every month, by the book on the other side. In whole paise. */
export function monthHeads(moves: Moves, keys: string[], way: "in" | "out", book: (id: string) => { name: string; group: string; groupId: string }): Head[] {
  const heads = new Map<string, Head>();
  keys.forEach((key, at) =>
    moves.months.get(key)?.forEach((row, id) => {
      if (!row[way]) return;
      const head = heads.get(id) ?? { id, ...book(id), months: keys.map(() => 0), total: 0 };
      head.months[at] += row[way];
      head.total += row[way];
      heads.set(id, head);
    })
  );
  return Array.from(heads.values());
}

/** The months from the first in which money moved to the last. */
export function busyMonths<Month extends { key: string }>(months: Month[], moves: Moves): Month[] {
  const busy = months.map((month) => (moves.months.get(month.key)?.size ?? 0) > 0);
  return months.slice(Math.max(0, busy.indexOf(true)), busy.lastIndexOf(true) + 1);
}

function monthSection(report: Report, moves: Moves, months: { key: string; label: string }[], scale: number): S {
  const size = SMALL * scale;
  const bookOf = (id: string) => {
    const book = report.books.get(id);
    return { name: book?.name ?? "No second book", group: book ? report.groupName(book) : "Not in a group", groupId: book?.group ?? "" };
  };
  const keys = months.map((month) => month.key);
  const sums = monthRows(moves, months);
  const sides = (["in", "out"] as const).map((way) => ({ way, heads: monthHeads(moves, keys, way, bookOf) }));
  const all = (value: number[]) => value.reduce((sum, item) => sum + item, 0);
  const inAll = all(sums.map((month) => month.in));
  const outAll = all(sums.map((month) => month.out));

  // The figures decide how wide a month is, the names have what is left.
  const most = (values: number[], unit: number) => Math.max(...values.map((value) => textWidth((value < 0 ? "−" : "") + rupees(value / unit), size, true)));
  const widths = (unit: number) => ({ month: Math.max(22, most(sums.flatMap((month) => [month.in, month.out, month.net]), unit) + 5), last: most([inAll, outAll], unit) + 8 });
  const room = (unit: number) => FULL - widths(unit).last - widths(unit).month * months.length;
  // Too large to stand beside each other: then in thousands, as in a company's accounts.
  const unit = room(1) >= NAMES * size ? 1 : 1000;
  const { last, month } = widths(unit);
  // The names take what they need, the months share the rest.
  const longest = Math.max(...sides.flatMap(({ heads }) => heads.flatMap((head) => [textWidth(head.name, size) + size, textWidth(head.group, size, true)]))) + PAD + size;
  const free = FULL - Math.max(NAMES * size, Math.min(longest, FULL * 0.36));
  const even = (free - 4) / (months.length + 1);
  const wide = Math.max(month, Math.min(64, even + 4 > last ? even : (free - last) / months.length));
  const paise = (value: number) => rupees(value / 100 / unit);
  const names = Math.max(NAMES * size, FULL - Math.max(last, wide + 4) - wide * months.length);
  const end = FULL - names - wide * months.length;
  const right = (x: number, at: number) => x + names + wide * (at + 1) - 3;

  const line = size * 1.5;
  const figures = (pen: Pen, values: number[], total: number, x: number, base: number, look: { bold?: boolean; color?: string }, colorOf?: (value: number) => string) => {
    const said = (value: number) => (value < 0 ? "−" : "") + paise(value);
    values.forEach((value, at) => value && pen.text(said(value), right(x, at), base, size, { ...look, color: colorOf?.(value) ?? look.color, to: "right" }));
    pen.text(said(total), x + FULL - PAD, base, size, { ...look, bold: true, color: colorOf?.(total) ?? look.color ?? C.ink, to: "right" });
  };

  const headHeight = size * 1.8;
  const head = strip(
    headHeight,
    (pen, x, y) => {
      const base = baseIn(y, headHeight, size);
      pen.box(x, y, FULL, headHeight, { fill: C.soft });
      months.forEach((month, at) => pen.text(month.label.slice(0, 3), right(x, at), base, size, { bold: true, color: C.text, to: "right" }));
      pen.text("Total", x + FULL - PAD, base, size, { bold: true, color: C.text, to: "right" });
      pen.line(x, y + headHeight, x + FULL, y + headHeight, C.edge, HAIR);
    },
    { box: true }
  );

  const bars = 54 * scale;
  const chart = strip(
    bars + 9,
    (pen, x, y) => {
      monthBars(pen, sums, x + names, y + 7, wide * months.length, bars);
      const said = (words: string, color: string, value: number, row: number) => {
        const base = y + 7 + size * 1.5 + row * size * 2.9;
        pen.text(words, x + PAD, base, size, { color: C.muted });
        pen.text("₹ " + rupees(value), x + PAD, base + size * 1.35, size * 1.3, { bold: true, color });
      };
      said("Money in", C.green, inAll, 0);
      said("Money out", C.red, outAll, 1);
    },
    { box: true }
  );

  const rows: R[] = [];
  sides.forEach(({ way, heads }) => {
    if (!heads.length) return;
    const sum = sums.map((month) => Math.round((way === "in" ? month.in : month.out) * 100));
    const color = way === "in" ? C.green : C.red;
    rows.push(
      strip(
        headHeight,
        (pen, x, y) => {
          const base = baseIn(y, headHeight, size);
          pen.box(x, y, FULL, headHeight, { fill: C.soft });
          pen.text(way === "in" ? "Money in" : "Money out", x + PAD, base, size, { bold: true, color });
          figures(pen, sum, all(sum), x, base, { bold: true, color });
          pen.line(x, y, x + FULL, y, C.edge, HAIR);
          pen.line(x, y + headHeight, x + FULL, y + headHeight, C.edge, HAIR);
        },
        { box: true, head }
      )
    );
    const groups = new Map<string, Head[]>();
    heads.forEach((item) => groups.set(item.group, [...(groups.get(item.group) ?? []), item]));
    Array.from(groups, ([name, own]) => ({ name, own: own.sort(byName) }))
      .sort(byName)
      .forEach(({ name, own }) => {
        const colour = report.colours.get(own[0].groupId);
        const alone = own.length === 1 && own[0].name === name;
        rows.push(
          strip(
            line,
            (pen, x, y) => {
              const base = baseIn(y, line, size);
              if (colour) pen.box(x, y, FULL, line, { fill: colour.tint });
              pen.text(shorten(name, size, names - PAD - 4, true), x + PAD, base, size, { bold: true, color: C.ink });
              figures(pen, months.map((_, at) => all(own.map((item) => item.months[at]))), all(own.map((item) => item.total)), x, base, { bold: true, color: C.ink });
              underline(pen, x, y + line, FULL);
            },
            { box: true, head }
          )
        );
        if (alone) return;
        own.forEach((item) =>
          rows.push(
            strip(
              line,
              (pen, x, y) => {
                const base = baseIn(y, line, size);
                pen.text(shorten(item.name, size, names - PAD - size - 4), x + PAD + size, base, size, { color: C.text });
                figures(pen, item.months, item.total, x, base, { color: C.text });
                underline(pen, x, y + line, FULL);
                const to = ["book-" + item.id, "summary-" + item.id].find(report.pageOf);
                if (to) pen.link(x, y, FULL, line, to);
              },
              { box: true, head }
            )
          )
        );
      });
  });
  const net = sums.map((month) => Math.round(month.net * 100));
  const footHeight = size * 2.1;
  rows.push(
    strip(
      footHeight,
      (pen, x, y) => {
        const base = baseIn(y, footHeight, size);
        pen.box(x, y, FULL, footHeight, { fill: C.soft });
        pen.text("In less out", x + PAD, base, size, { bold: true, color: C.ink });
        figures(pen, net, all(net), x, base, { bold: true }, sideColor);
        pen.line(x, y, x + FULL, y, C.edge, 0.6);
      },
      { box: true, head }
    )
  );
  return { ...titles({ id: MONTHS_ID, title: "Month by month", note: `money that came to all accounts and went from them, in ${unit > 1 ? "thousands of" : "whole"} rupees` }), rows: [chart, ...rows], keep: true };
}

/** What every head brought or took in each month; nothing when all of it was in one month. */
export function monthParts(report: Report, newPage: boolean): Part[] {
  const { fy } = report;
  const moves = movesOf(fy.accounts as never[], fy.groups, "all");
  const months = busyMonths(monthsOfYear(fireDate(fy.fyStart), fireDate(fy.fyEnd)), moves);
  if (months.length < 2) return [];
  return [{ newPage, fit: { least: 0.9, most: LARGEST, make: (scale) => [{ sections: [monthSection(report, moves, months, scale)] }] } }];
}

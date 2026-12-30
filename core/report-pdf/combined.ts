import { type BookKind, drCr } from "../utils/drcr";
import type { Book } from "../voucher/_schema";
import { combinedSummary, entryWords } from "./bookSummary";
import { sumTable } from "./bookPages";
import type { CardSection } from "./cardFill";
import type { Report } from "./config";
import { type Sizes, dateWidth, entryText, putEntryText, shortDate, sizesOf } from "./entryText";
import { shorten, textWidth, wrapRuns } from "./letters";
import { C, COLUMN, FULL, HAIR, LEADING, PAD, type R, amount, baseIn, firstBase, ground, moneyWidth, partTitle, putLines, putMoney, rowHeight, ruleOff, sideColor, some, strip, titles, underline } from "./look";
import type { Part } from "./pages";
import type { Draw } from "./pen";
import type { HeadEntry, Line } from "./statementLines";
import { noteRow } from "./table";

type Combined = { id: string; title: string; kind: BookKind; books: Book[] };
type Row = { id?: string; name: string; opening: number; dr: number; cr: number; closing: number };

/** What each book brought to a combined summary; the total line has the opening and closing balance of all. */
function booksTable(report: Report, kind: BookKind, rows: Row[], total: Omit<Row, "name">, { size, small }: Sizes): R[] {
  const all = [...rows, { ...total, name: "Total" }];
  const money = (pick: (row: Row) => number, bold: boolean, side: boolean) => Math.max(34, ...all.map((row) => (side ? moneyWidth(pick(row), size, bold) : textWidth(amount(pick(row)), size, true)))) + 12;
  const wide = { closing: money((row) => row.closing, true, true), dr: money((row) => row.dr, true, false), cr: money((row) => row.cr, true, false), opening: money((row) => row.opening, true, true) };
  const right = { closing: FULL - PAD, dr: FULL - PAD - wide.closing, cr: FULL - PAD - wide.closing - wide.dr, opening: FULL - PAD - wide.closing - wide.dr - wide.cr };
  const names = right.opening - wide.opening - PAD;
  const height = small * 1.75;
  const head = strip(
    height,
    (pen, x, y) => {
      const base = baseIn(y, height, small);
      pen.box(x, y, FULL, height, { fill: C.soft });
      pen.text("Book", x + PAD, base, small, { bold: true, color: C.text });
      ([["Opening", right.opening], ["Cr", right.cr], ["Dr", right.dr], ["Closing", right.closing]] as const).forEach(([text, at]) => pen.text(text, x + at, base, small, { bold: true, color: C.text, to: "right" }));
      pen.line(x, y + height, x + FULL, y + height, C.edge, HAIR);
    },
    { box: true }
  );
  const put = (row: Row, last: boolean): Draw => (pen, x, y) => {
    const base = last ? y + size * 1.32 : firstBase(y, size);
    const look = { bold: last, color: last ? C.ink : C.text };
    pen.text(shorten(row.name, size, names, last), x + PAD, base, size, { bold: last, color: C.ink });
    if (some(row.opening)) putMoney(pen, row.opening, drCr(row.opening, kind), x + right.opening, base, size, look);
    if (some(row.cr)) pen.text(amount(row.cr), x + right.cr, base, size, { ...look, to: "right" });
    if (some(row.dr)) pen.text(amount(row.dr), x + right.dr, base, size, { ...look, to: "right" });
    if (some(row.closing) || last) putMoney(pen, row.closing, drCr(row.closing, kind), x + right.closing, base, size, { bold: true, color: sideColor(row.closing) });
    if (last) {
      pen.line(x, y, x + FULL, y, C.edge, HAIR);
      ruleOff(pen, x + right.closing, moneyWidth(row.closing, size, true), base + 2.4);
    } else {
      underline(pen, x, y + rowHeight(1, size), FULL);
      const to = ["book-" + row.id, "summary-" + row.id].find(report.pageOf);
      if (to) pen.link(x, y, FULL, rowHeight(1, size), to);
    }
  };
  return all.map((row, i) => strip(i < rows.length ? rowHeight(1, size) : size * 2.1, put(row, i === rows.length), { head, box: true }));
}

const cancelOut = (transfers: number, words: string, head?: R): R[] => (some(transfers) ? [noteRow(`Entries between these books (₹ ${amount(transfers)}) cancel out${words}`, FULL, head)] : []);

/** The entries stand this far in from their head's name. */
const INDENT = 5;
/** A narration in the summary may take this many lines; whole it stands in its book. */
const NOTE_LINES = 2;

const signed = (value: number) => (value < 0 ? "−" : "") + amount(value);

/** One side of the summary: every head a card with what its total is made of. */
function sideCards(report: Report, title: string, label: "Cr" | "Dr", lines: Line[], sum: number, sizes: Sizes): CardSection<Draw | null> {
  const { size } = sizes;
  const large = size * 1.1;
  const entries = lines.flatMap((line) => line.entries ?? []);
  const amounts = Math.max(30, ...entries.map((entry) => textWidth(signed(entry.amount), size))) + 6;
  const dates = dateWidth(size);
  const words = COLUMN - PAD * 2 - INDENT - dates - amounts;

  const headRow = (line: Line, goesOn: boolean): R => {
    const value = amount(line.balance);
    const book = line.book && report.books.get(line.book);
    const colour = book && report.colourOf(book);
    const name = wrapRuns([{ text: line.name, bold: true, color: C.ink }, ...(goesOn ? [{ text: " continued", color: C.text }] : [])], large, COLUMN - PAD * 2 - textWidth(value, large, true) - 8);
    const height = name.length * large * LEADING + large * 0.62;
    return strip(
      height,
      (pen, x, y, width) => {
        if (colour) ground(pen, colour, x, y, width, height);
        else pen.box(x, y, width, height, { fill: C.soft });
        const base = y + large * 1.24;
        putLines(pen, name, x + PAD, base, large);
        if (!goesOn) pen.text(value, x + width - PAD, base, large, { bold: true, color: C.ink, to: "right" });
        if (line.entries?.length) pen.line(x, y + height, x + width, y + height, C.edge, HAIR);
      },
      { box: true }
    );
  };

  const entryRow = (entry: HeadEntry): R => {
    const text = entryWords(entry);
    // The book it was made in stands out: that is what the reader looks for.
    const at = entry.side === "Cr" ? 5 : text.length - entry.book.length;
    const said = [
      { text: text.slice(0, at), color: C.text },
      { text: text.slice(at, at + entry.book.length), bold: true, color: C.ink },
      { text: text.slice(at + entry.book.length), color: C.text },
    ].filter((run) => run.text);
    const about = entryText(said, entry.narration, sizes, { room: words, below: words + amounts, most: NOTE_LINES });
    const { height } = about;
    return strip(
      height,
      (pen, x, y, width) => {
        const base = firstBase(y, size);
        const left = x + PAD + INDENT;
        // The line is at its top, so none is left hanging under the last entry.
        underline(pen, x, y, width);
        pen.text(shortDate(entry.date), left, base, size, { color: C.muted });
        putEntryText(pen, about, left + dates, base, sizes);
        pen.text(signed(entry.amount), x + width - PAD, base, size, { color: entry.amount < 0 ? C.red : C.text, to: "right" });
      },
      { box: true }
    );
  };

  const caption = (text: string, note?: string) => partTitle({ title: text, note, size: 11 });
  const height = large * 2;
  return {
    title: caption(`${label} side`),
    onTop: caption(`${title}: ${label} side`),
    again: caption(`${title}: ${label} side`, "continued"),
    cards: lines.map((line) => ({ title: headRow(line, false), again: headRow(line, true), rows: (line.entries ?? []).map(entryRow) })),
    foot: strip(height, (pen, x, y) => {
      const base = y + large * 1.3;
      const value = amount(sum);
      pen.box(x, y, FULL, height, { fill: C.soft, round: 4 });
      pen.text(`Total ${label} side`, x + PAD, base, large, { bold: true, color: C.ink });
      pen.text(value, x + FULL - PAD, base, large, { bold: true, color: C.ink, to: "right" });
    }),
  };
}

/** Several books read as one. `nested`: every entry under its head, so it can be seen how the total came. */
export function combinedPages(report: Report, { id, title, kind, books }: Combined, { nested, newPage, scale = 1 }: { nested: boolean; newPage?: boolean; scale?: number }): Part[] {
  const sizes = sizesOf(scale);
  const all = combinedSummary(books, kind, report.names, nested);
  const heading = titles({ id, title, right: `${books.length} books as one` });
  const table = booksTable(report, kind, all.rows, all.total, sizes);
  if (!nested) {
    const note = cancelOut(all.transfers, " and are not in the table above. Cr and Dr below include them.");
    return [
      {
        newPage,
        sections: [
          { ...heading, keep: true, rows: [...sumTable(all, { width: FULL, columns: 4, ...sizes }), ...note] },
          { again: heading.again, keep: books.length < 12, rows: table },
        ],
      },
    ];
  }
  const filled = (lines: Line[]) => lines.filter((line) => some(line.balance));
  const sides = [
    { label: "Cr" as const, lines: filled(all.left), sum: all.leftTotal },
    { label: "Dr" as const, lines: filled(all.right), sum: all.rightTotal },
  ].filter(({ lines }) => lines.length);
  return [
    { newPage, sections: [{ ...heading, keep: books.length < 12, rows: [...table, ...cancelOut(all.transfers, ": they are in Cr and Dr above, not under the heads below.")] }] },
    ...sides.map(({ label, lines, sum }) => ({ cards: sideCards(report, title, label, lines, sum, sizes) })),
  ];
}

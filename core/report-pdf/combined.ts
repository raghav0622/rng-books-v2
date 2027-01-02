import { type BookKind, drCr } from "../utils/drcr";
import type { Book } from "../voucher/_schema";
import { combinedSummary, entryBook } from "./bookSummary";
import { sumTable } from "./bookPages";
import type { Card, CardSection } from "./cardFill";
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
  const wide = { closing: money((row) => row.closing, true, true), cr: money((row) => row.cr, true, false), dr: money((row) => row.dr, true, false), opening: money((row) => row.opening, true, true) };
  const right = { closing: FULL - PAD, cr: FULL - PAD - wide.closing, dr: FULL - PAD - wide.closing - wide.cr, opening: FULL - PAD - wide.closing - wide.cr - wide.dr };
  const names = right.opening - wide.opening - PAD;
  const height = small * 1.75;
  const head = strip(
    height,
    (pen, x, y) => {
      const base = baseIn(y, height, small);
      pen.box(x, y, FULL, height, { fill: C.soft });
      pen.text("Book", x + PAD, base, small, { bold: true, color: C.text });
      ([["Opening", right.opening], ["Dr", right.dr], ["Cr", right.cr], ["Closing", right.closing]] as const).forEach(([text, at]) => pen.text(text, x + at, base, small, { bold: true, color: C.text, to: "right" }));
      pen.line(x, y + height, x + FULL, y + height, C.edge, HAIR);
    },
    { box: true }
  );
  const put = (row: Row, last: boolean): Draw => (pen, x, y) => {
    const base = last ? y + size * 1.32 : firstBase(y, size);
    const look = { bold: last, color: last ? C.ink : C.text };
    const name = shorten(row.name, size, names, last);
    pen.text(name, x + PAD, base, size, { bold: last, color: C.ink });
    const group = !last && row.id ? report.groupOf(row.id)?.name : undefined;
    const from = textWidth(name, size, last) + size;
    // Whose group it is, where its name leaves room for it.
    if (group && from + 40 < names) pen.text(shorten(group, small, names - from), x + PAD + from, base, small, { color: C.muted });
    if (some(row.opening)) putMoney(pen, row.opening, drCr(row.opening, kind), x + right.opening, base, size, look);
    if (some(row.dr)) pen.text(amount(row.dr), x + right.dr, base, size, { ...look, to: "right" });
    if (some(row.cr)) pen.text(amount(row.cr), x + right.cr, base, size, { ...look, to: "right" });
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

/** Two strips as one, so the first is never left alone at the end of a page. */
const stacked = (over: R, under: R): R =>
  strip(
    over.h + under.h,
    (pen, x, y, width) => {
      over.node?.(pen, x, y, width);
      under.node?.(pen, x, y + over.h, width);
    },
    { mark: over.mark }
  );

/** What a group's name stands on, unlike the heads under it. */
const BAND = { fill: C.ink, text: "#FFFFFF", quiet: "#D9D5CC" };

/** One side with its entries: every group on a dark band, under it its heads, each a card with what its total is made of. */
function sideCards(report: Report, title: string, kind: BookKind, label: "Dr" | "Cr", lines: Line[], sum: number, sizes: Sizes, over?: R): CardSection<Draw | null> {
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

  /** A group over the whole width with what it comes to, and its head when it has only one. */
  const groupRow = (group: Line, about: string, goesOn = false): R => {
    const value = amount(group.balance);
    const size = large * 1.1;
    const name = wrapRuns([{ text: group.name, bold: true, color: BAND.text }, { text: `${about ? ` · ${about}` : ""}${goesOn ? " continued" : ""}`, color: BAND.quiet }], size, FULL - PAD * 2 - textWidth(value, size, true) - 8);
    const height = name.length * size * LEADING + size * 0.62;
    return strip(
      height,
      (pen, x, y, width) => {
        pen.box(x, y, width, height, { fill: BAND.fill });
        const base = y + size * 1.24;
        putLines(pen, name, x + PAD, base, size);
        if (!goesOn) pen.text(value, x + width - PAD, base, size, { bold: true, color: BAND.text, to: "right" });
      },
      { box: true }
    );
  };

  const entryRow = (entry: HeadEntry): R => {
    // The head above says the other book already.
    const [way, book] = entryBook(entry);
    const said = [{ text: way, color: C.text }, { text: book, bold: true, color: C.ink }];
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

  // Under the last group they would seem to be of it.
  const first = lines.findIndex((line) => !line.level && !line.bold);
  const loose = lines.filter((line) => !line.level && !line.bold);
  const parted = first > 0 && lines[first - 1].level ? [...lines.slice(0, first), { name: "In no group", level: "group" as const, balance: loose.reduce((all, line) => all + line.balance, 0) }, ...lines.slice(first)] : lines;

  const cards: Card<Draw | null>[] = [];
  /** The group each card is in, where it stands under the group's band. */
  const groupOfCard: (string | undefined)[] = [];
  parted.forEach((line: Line, at) => {
    const group = line.level === "group" ? line : undefined;
    const end = group ? parted.findIndex((other, i) => i > at && (other.level === "group" || other.bold)) : 0;
    const own = group ? parted.slice(at + 1, end < 0 ? undefined : end) : [];
    const last = cards[cards.length - 1];
    // A group of one head is one card: its amount is not said twice.
    if (last?.alone && parted[at - 1]?.level === "group") return;
    if (group && own.length === 1) cards.push({ title: groupRow(group, own[0].name), again: groupRow(group, own[0].name, true), rows: (own[0].entries ?? []).map(entryRow), alone: true });
    else if (group) cards.push({ title: groupRow(group, `${own.length} books`), again: groupRow(group, ""), rows: [], leads: true });
    else cards.push({ title: headRow(line, false), again: headRow(line, true), rows: (line.entries ?? []).map(entryRow) });
    groupOfCard.push(group ? undefined : line.bold ? undefined : parted.slice(0, at).reverse().find((other) => other.level === "group")?.name);
  });

  const caption = (text: string, note?: string) => partTitle({ title: text, note, size: 11 });
  // What the sides of an account mean.
  const meaning = kind === "account" ? (label === "Dr" ? "what came in" : "what went out") : undefined;
  const height = large * 2;
  return {
    title: over ? stacked(over, caption(`${label} side`, meaning)) : caption(`${label} side`, meaning),
    onTop: over ? stacked(over, caption(`${label} side`, meaning)) : caption(`${title}: ${label} side`, meaning),
    again: caption(`${title}: ${label} side`, "continued"),
    againWith: (card) => caption(`${title}: ${label} side`, groupOfCard[card] ? `${groupOfCard[card]} continued` : "continued"),
    cards,
    foot: strip(height, (pen, x, y) => {
      const base = y + large * 1.3;
      const value = amount(sum);
      pen.box(x, y, FULL, height, { fill: C.soft, round: 4 });
      pen.text(`Total ${label} side`, x + PAD, base, large, { bold: true, color: C.ink });
      pen.text(value, x + FULL - PAD, base, large, { bold: true, color: C.ink, to: "right" });
    }),
  };
}

/** Several books read as one: both sides by group and book, and what each of the books brought. */
export function combinedPages(report: Report, { id, title, kind, books }: Combined, { scale = 1 }: { scale?: number }): Part[] {
  const sizes = sizesOf(scale);
  const all = combinedSummary(books, kind, report.names, false, report.groupOf);
  const heading = titles({ id, title, right: `${books.length} books as one` });
  const note = cancelOut(all.transfers, " and are not in the table above. Dr and Cr below include them.");
  return [
    {
      sections: [
        { ...heading, keep: true, rows: [...sumTable(all, { width: FULL, columns: 4, colours: report.colours, ...sizes }), ...note] },
        { again: heading.again, keep: books.length < 12, rows: booksTable(report, kind, all.rows, all.total, sizes) },
      ],
    },
  ];
}

export const entriesId = (id: string) => id + "-entries";
/** The same books with every entry under its head, so it can be seen how each total came. */
export function combinedEntries(report: Report, { id, title, kind, books }: Combined, { scale = 1 }: { scale?: number }): Part[] {
  const all = combinedSummary(books, kind, report.names, true, report.groupOf);
  const filled = (lines: Line[]) => lines.filter((line) => some(line.balance));
  const sides = [
    { label: "Dr" as const, lines: filled(all.left), sum: all.leftTotal },
    { label: "Cr" as const, lines: filled(all.right), sum: all.rightTotal },
  ].filter(({ lines }) => lines.length);
  if (!sides.length) return [];
  const heading = partTitle({ id: entriesId(id), title: `${title}: entries by group`, note: "how each total above came", size: 13 });
  return sides.map(({ label, lines, sum }, at) => ({ cards: sideCards(report, title, kind, label, lines, sum, sizesOf(scale), at ? undefined : heading) }));
}

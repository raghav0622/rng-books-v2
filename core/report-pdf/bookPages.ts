import { fireDate } from "@/schema-utils";
import { bookMonths } from "../book/bookMonths";
import { monthsOfYear } from "../recurring/schedule";
import { type BookKind, drCr, drThenCr, fromTo, kindOfRecord } from "../utils/drcr";
import { ifscLabel } from "../utils/ifsc";
import type { Book, BookEntry } from "../voucher/_schema";
import { bookSummarySides } from "./bookSummary";
import type { Report } from "./config";
import { type Sizes, dateWidth, entryText, monthName, putEntryText, shortDate, sizesOf } from "./entryText";
import { textWidth, wrapRuns } from "./letters";
import {
  C, COLUMN, FULL, HAIR, LEADING, PAD, type R, type S, SIZE, SMALL, amount, baseIn, entryCount, firstBase, ground, moneyWidth, partTitle, putLines, putMoney, rowHeight, ruleOff, rupees,
  sideColor, sided, some, strip, underline,
} from "./look";
import { sectionHeight } from "./pageFill";
import type { Part } from "./pages";
import type { Pen } from "./pen";
import type { Line } from "./statementLines";
import { type Cell, factLines, figuresRow, gridRows, headRow, monthBars, putFacts, totalRow } from "./table";

export function bookFigures(book: Book) {
  const kind = kindOfRecord(book.recordType);
  const entries = (book.transactions ?? []) as BookEntry[];
  const first = entries[0];
  // The opening balance entry is the Opening; debits and credits leave it out.
  const lead = entries.findIndex((t) => t.transacionCategory !== "open");
  const openRows = lead < 0 ? entries : entries.slice(0, lead);
  const rest = entries.slice(openRows.length);
  const opening = openRows.length
    ? openRows[openRows.length - 1].nextBalance
    : first
      ? first.nextBalance - (first.type === "CR" ? first.amount : -first.amount)
      : book.balance;
  let dr = 0;
  let cr = 0;
  rest.forEach((t) => {
    if (sideOf(t, kind) === "Dr") dr += t.amount;
    else cr += t.amount;
  });
  return { kind, entries: rest, opening, dr, cr };
}
const sideOf = (t: BookEntry, kind: BookKind) => drCr(t.type === "CR" ? 1 : -1, kind);

/** Account number and bank, where the book has them. */
const bankFacts = (book: Book): [string, string][] => [
  ...("accountNumber" in book && book.accountNumber ? [["A/c no.", String(book.accountNumber)] as [string, string]] : []),
  ...("ifscCode" in book && book.ifscCode ? [["IFSC", ifscLabel(String(book.ifscCode))] as [string, string]] : []),
];

/* ---------- a book in one column of the page ---------- */

/** Name and closing balance on the ground of the book's group, and what the reader asks for first under them. */
function bookHead(report: Report, book: Book, id: string, width: number, { size, small }: Sizes): R {
  const { kind, entries, opening, dr, cr } = bookFigures(book);
  const large = size * 1.26;
  const closing = moneyWidth(book.balance, large, true);
  const name = wrapRuns([{ text: book.name, bold: true, color: C.ink }], large, width - PAD * 2 - closing - 8);
  const facts = factLines(
    [
      ["", report.groupName(book)],
      ...bankFacts(book),
      ...((entries.length
        ? [...(some(opening) ? [["Opening", sided(opening, kind)]] : []), ...(some(dr) ? [["Dr", amount(dr)]] : []), ...(some(cr) ? [["Cr", amount(cr)]] : []), ["", entryCount(entries.length)]]
        : [["", "no entries"]]) as [string, string][]),
    ],
    small,
    width - PAD * 2
  );
  const above = 3.5 + name.length * large * LEADING;
  const height = above + facts.length * small * 1.3 + 4;
  return strip(
    height,
    (pen, x, y) => {
      ground(pen, report.colourOf(book), x, y, width, height);
      const base = y + 3 + large;
      putLines(pen, name, x + PAD, base, large);
      putMoney(pen, book.balance, drCr(book.balance, kind), x + width - PAD, base, large, { bold: true, color: sideColor(book.balance) });
      putFacts(pen, facts, x + PAD, y + above + small * 0.95, small);
      if (entries.length) pen.line(x, y + height, x + width, y + height, C.edge, 0.6);
    },
    { box: true, mark: { id, name: book.name, under: id.startsWith("summary-") ? `summaries-${kind}s` : `${kind}s` } }
  );
}
function headAgain(report: Report, book: Book, width: number, { size, small }: Sizes): R {
  const height = size * 1.66;
  return strip(
    height,
    (pen, x, y) => {
      ground(pen, report.colourOf(book), x, y, width, height);
      const base = baseIn(y, height, size);
      pen.text(book.name, x + PAD, base, size, { bold: true, color: C.ink });
      pen.text("continued", x + width - PAD, base, small, { color: C.text, to: "right" });
      pen.line(x, y + height, x + width, y + height, C.edge, HAIR);
    },
    { box: true }
  );
}

/** Strips drawn as one, so nothing comes between them. */
function joined(...rows: R[]): R {
  const height = rows.reduce((sum, row) => sum + row.h, 0);
  return strip(
    height,
    (pen, x, y, width) => {
      let top = y;
      rows.forEach((row) => {
        row.node?.(pen, x, top, width);
        top += row.h;
      });
    },
    { box: rows[0].box, mark: rows[0].mark }
  );
}

/** A short book is moved to the next column whole; a long one runs on. */
const SHORT_BOOK = 170;
/** Months get a line of their own where they have at least this many entries. */
const PER_MONTH = 3;

/** Every entry of one book, drawn in one column of the page. `bare`: its name and sums stand above already. */
function entriesCard(report: Report, book: Book, bare: boolean, sizes: Sizes): S {
  const { size, small } = sizes;
  const { kind, entries, opening, dr, cr } = bookFigures(book);
  const width = COLUMN;
  // Its name and balance say all there is to say.
  if (!entries.length) return { title: bookHead(report, book, "book-" + book.id, width, sizes), rows: [], keep: true };
  const most = (values: number[]) => Math.max(0, ...values);
  const amounts = most([...entries.map((t) => moneyWidth(t.amount, size)), moneyWidth(Math.max(dr, cr), size, true)]) + 6;
  const balances = most([...entries.map((t) => moneyWidth(t.nextBalance, size, true)), moneyWidth(opening, size, true), moneyWidth(book.balance, size, true)]) + 6;
  // The entry's number in its book, as on screen.
  const numbers = most(entries.map((t) => textWidth(String(t.serial), small))) + 5;
  const at = { date: PAD + numbers, words: PAD + numbers + dateWidth(size), amount: width - PAD - balances, balance: width - PAD };
  const room = at.amount - amounts - at.words;

  const heads = strip(
    small * 1.65,
    (pen, x, y) => {
      const height = small * 1.65;
      const base = baseIn(y, height, small);
      const look = { bold: true, color: C.text };
      pen.box(x, y, width, height, { fill: C.soft });
      pen.text("#", x + PAD, base, small, look);
      pen.text("Date", x + at.date, base, small, look);
      pen.text("Particulars", x + at.words, base, small, look);
      pen.text("Amount ₹", x + at.amount, base, small, { ...look, to: "right" });
      pen.text("Balance ₹", x + at.balance, base, small, { ...look, to: "right" });
      pen.line(x, y + height, x + width, y + height, C.edge, HAIR);
    },
    { box: true }
  );

  const rows: R[] = [];
  if (some(opening)) {
    const height = rowHeight(1, size);
    rows.push(
      strip(
        height,
        (pen, x, y) => {
          const base = firstBase(y, size);
          pen.text("Opening balance", x + at.words, base, size, { bold: true, color: C.ink });
          putMoney(pen, opening, drCr(opening, kind), x + at.balance, base, size, { bold: true, color: sideColor(opening) });
          underline(pen, x, y + height, width);
        },
        { box: true }
      )
    );
  }
  // A long book month by month: the month with its sums stands over its entries, and again where a column begins.
  const keyOf = (t: BookEntry) => fireDate(t.date).getFullYear() * 12 + fireDate(t.date).getMonth();
  const months = new Map<number, { label: string; dr: number; cr: number }>();
  entries.forEach((t) => {
    const key = keyOf(t);
    const month = months.get(key) ?? { label: `${monthName(key % 12)} ${Math.floor(key / 12)}`, dr: 0, cr: 0 };
    month[sideOf(t, kind) === "Dr" ? "dr" : "cr"] += t.amount;
    months.set(key, month);
  });
  const byMonth = months.size > 1 && entries.length >= months.size * PER_MONTH;
  const monthLines = new Map<number, R>();
  if (byMonth) {
    months.forEach((month, key) => {
      const height = small * 1.65;
      const facts = factLines([...(some(month.dr) ? [["Dr", amount(month.dr)] as [string, string]] : []), ...(some(month.cr) ? [["Cr", amount(month.cr)] as [string, string]] : [])], small, width);
      const last = facts[0][facts[0].length - 1];
      const wide = last ? last.x + last.at + textWidth(last.value, small, true) : 0;
      monthLines.set(
        key,
        strip(
          height,
          (pen, x, y) => {
            const base = baseIn(y, height, small);
            pen.box(x, y, width, height, { fill: C.soft });
            pen.text(month.label, x + PAD, base, small, { bold: true, color: C.ink });
            putFacts(pen, facts, x + width - PAD - wide, base, small);
            underline(pen, x, y + height, width);
          },
          { box: true }
        )
      );
    });
  }

  entries.forEach((t) => {
    const side = sideOf(t, kind);
    const otherId = t.primaryBook === book.id ? (t as { secondaryBook?: string }).secondaryBook : t.primaryBook;
    const other = (otherId && report.names.get(otherId)) || (t.primaryBookType === "capital" ? "Capital A/c" : "—");
    // A cheque's or payment's number only in the statement of one book: a report of all of them would be half as long again.
    const note = [t.particular, bare && t.reference ? "Ref " + t.reference : ""].filter(Boolean).join(" · ");
    const words = entryText([{ text: fromTo(side) + " ", color: C.muted }, { text: other, bold: true, color: C.ink }], note, sizes, { room, below: width - PAD - at.words });
    const { height } = words;
    rows.push(
      strip(
        height,
        (pen, x, y) => {
          const base = firstBase(y, size);
          pen.text(String(t.serial), x + PAD, base, small, { color: C.muted });
          pen.text(shortDate(fireDate(t.date)), x + at.date, base, size, { color: C.text });
          putEntryText(pen, words, x + at.words, base, sizes);
          putMoney(pen, t.amount, side, x + at.amount, base, size, { color: sideColor(t.type === "CR" ? 1 : -1) });
          putMoney(pen, t.nextBalance, drCr(t.nextBalance, kind), x + at.balance, base, size, { bold: true, color: sideColor(t.nextBalance) });
          underline(pen, x, y + height, width);
        },
        { box: true, head: monthLines.get(keyOf(t)) }
      )
    );
  });

  // Each sum under its column, the closing balance beside the last one.
  const sums = ([["Dr", dr], ["Cr", cr]] as const).filter(([, value]) => some(value));
  const line = size * 1.32;
  const height = sums.length * line + 6.5;
  const foot = strip(
        height,
        (pen, x, y) => {
          pen.line(x, y, x + width, y, C.edge, 0.6);
          sums.forEach(([side, value], i) => {
            const base = y + 2.5 + size * 0.9 + i * line;
            pen.text(sums.length > 1 ? `Total ${side}` : "Total", x + at.words, base, size, { bold: true, color: C.ink });
            putMoney(pen, value, side, x + at.amount, base, size, { bold: true, color: C.ink });
            if (i < sums.length - 1) return;
            putMoney(pen, book.balance, drCr(book.balance, kind), x + at.balance, base, size, { bold: true, color: sideColor(book.balance) });
            ruleOff(pen, x + at.balance, moneyWidth(book.balance, size, true), base + 2.4);
          });
        },
        { box: true }
      );

  const section: S = {
    title: bare ? heads : joined(bookHead(report, book, "book-" + book.id, width, sizes), heads),
    again: joined(headAgain(report, book, width, sizes), heads),
    rows,
    foot,
  };
  return { ...section, keep: sectionHeight(section) <= SHORT_BOOK };
}

/** Every entry of these books, two columns to a page. */
export const entryParts = (report: Report, books: Book[], { title, id, bare, scale = 1 }: { title?: string; id?: string; bare?: boolean; scale?: number }): Part[] =>
  books.length
    ? [
        {
          columns: 2,
          gap: 9,
          heading: title ? { title: partTitle({ id, title, note: `every entry of ${books.length} ${books.length === 1 ? "book" : "books"}`, size: 13 }) } : undefined,
          sections: books.map((book) => entriesCard(report, book, !!bare, sizesOf(scale))),
        },
      ]
    : [];

/* ---------- a book as one Dr / Cr table ---------- */

const some2 = (lines: Line[]) => lines.filter((line) => some(line.balance));
/** A group stands on its colour with its total, its books are set in under it. */
const cellOf = (line: Line, colours?: Report["colours"]): Cell => ({
  name: line.name,
  value: line.balance,
  ...(line.level === "item" ? { indent: 6, quiet: true } : { bold: line.level === "group" || line.bold }),
  ground: line.level === "group" ? colours?.get(line.group!)?.c ?? C.soft : undefined,
});

/** The cells in columns of at most so many. No column ends with a group's name, and one that begins inside a group says which. */
function inColumns(lines: Line[], each: number, colours?: Report["colours"]): Cell[][] {
  const columns: Cell[][] = [[]];
  let group: Line | undefined;
  lines.forEach((line, i) => {
    if (line.level !== "item") group = line.level === "group" ? line : undefined;
    const last = columns[columns.length - 1];
    if (last.length && last.length + (line.level === "group" && lines[i + 1] ? 2 : 1) > each) {
      columns.push(line.level === "item" && group ? [{ ...cellOf(group, colours), name: `${group.name} continued`, value: undefined }] : []);
    }
    columns[columns.length - 1].push(cellOf(line, colours));
  });
  return columns;
}

type Sides = { left: Line[]; right: Line[]; leftTotal: number; rightTotal: number };
/** Dr on the left, Cr on the right. With four columns the longer side takes more of them, so the table is low. */
export function sumTable({ leftTotal, rightTotal, ...sides }: Sides, { width, columns, colours, size = SIZE, small = SMALL }: { width: number; columns: number; colours?: Report["colours"] } & Partial<Sizes>): R[] {
  const left = some2(sides.left);
  const right = some2(sides.right);
  let cut = columns / 2;
  const least = (lines: Line[], count: number) => {
    let each = Math.max(2, Math.ceil(lines.length / count));
    while (inColumns(lines, each).length > count) each += 1;
    return each;
  };
  const rows = (at: number) => Math.max(least(left, at), least(right, columns - at));
  for (let at = 1; at < columns; at += 1) if (rows(at) < rows(cut)) cut = at;
  const each = rows(cut);
  const part = (lines: Line[], count: number) => {
    const made = inColumns(lines, each, colours);
    return Array.from({ length: count }, (_, i) => made[i] ?? []);
  };
  const head = headRow([{ text: "Dr", right: "net amounts ₹", from: 0 }, { text: "Cr", right: "net amounts ₹", from: cut }], { width, size: small, count: columns, strong: cut });
  return [
    ...gridRows([...part(left, cut), ...part(right, columns - cut)], { width, size, strong: cut, head }),
    // One amount on each side is its own total.
    ...(left.length < 2 && right.length < 2 ? [] : [totalRow(
      [
        { label: "Total", value: amount(leftTotal), from: 0, to: cut },
        { label: "Total", value: amount(rightTotal), from: cut, to: columns },
      ],
      { width, count: columns, size, strong: cut, head }
    )]),
  ];
}

/** Half as wide as the page where that takes less paper, else over all of it. */
function summaryCard(report: Report, book: Book, sizes: Sizes): { wide: boolean; section: S } {
  const card = (width: number, columns: number): S => ({
    keep: true,
    title: bookHead(report, book, "summary-" + book.id, width, sizes),
    again: headAgain(report, book, width, sizes),
    rows: book.transactions?.length ? sumTable(bookSummarySides(book, report.names, report.groupOf), { width, columns, colours: report.colours, ...sizes }) : [],
  });
  const [half, full] = [card(COLUMN, 2), card(FULL, 4)];
  const wide = sectionHeight(half) > 420 || sectionHeight(full) < sectionHeight(half) * 0.47;
  return { wide, section: wide ? full : half };
}

/** One table for each book. Those that need the whole width have it, the others stand two beside each other. */
export function summaryParts(report: Report, books: Book[], { title, id, newPage, scale = 1 }: { title: string; id: string; newPage?: boolean; scale?: number }): Part[] {
  const parts: Part[] = [];
  books.map((book) => summaryCard(report, book, sizesOf(scale))).forEach(({ wide, section }) => {
    const columns = wide ? 1 : 2;
    const last = parts[parts.length - 1];
    if (last?.columns === columns) last.sections!.push(section);
    else parts.push({ columns, gap: 9, sections: [section] });
  });
  const heading = { title: partTitle({ id, title, note: `${books.length} ${books.length === 1 ? "book" : "books"}, net amounts`, size: 13 }) };
  return parts.map((part, at) => (at ? part : { ...part, heading, newPage }));
}

/* ---------- one book on its own ---------- */

/** The book month by month: bars, what came and went, and what it stood at. */
function monthTable(book: Book, kind: BookKind, fy: { fyStart: unknown; fyEnd: unknown }): R[] {
  const all = bookMonths((book.transactions ?? []) as BookEntry[], monthsOfYear(fireDate(fy.fyStart as Date), fireDate(fy.fyEnd as Date)));
  const busy = all.map((month) => month.in > 0 || month.out > 0);
  const months = all.slice(busy.indexOf(true), busy.lastIndexOf(true) + 1);
  if (busy.filter(Boolean).length < 2) return [];
  const label = 42;
  const total = 56;
  const wide = (FULL - label - total) / months.length;
  const [bars, line] = [30, SMALL * 1.6];
  const height = 6 + bars + line * 4 + 3;
  type MonthLine = { name: string; color?: string; of: (month: (typeof months)[number]) => number | null; sum?: number };
  const came: MonthLine = { name: drCr(1, kind), color: C.green, of: (month) => month.in, sum: months.reduce((sum, month) => sum + month.in, 0) };
  const went: MonthLine = { name: drCr(-1, kind), color: C.red, of: (month) => month.out, sum: months.reduce((sum, month) => sum + month.out, 0) };
  const lines: MonthLine[] = [...drThenCr(went, came, kind), { name: "Balance", of: (month) => month.closing }];
  return [
    strip(
      height,
      (pen, x, y) => {
        const from = x + label;
        monthBars(pen, months, from, y + 6, wide * months.length, bars, drThenCr("out", "in", kind));
        const base = (row: number) => baseIn(y + 6 + bars + line * row, line, SMALL);
        months.forEach((month, at) => {
          const right = from + wide * (at + 1) - 4;
          pen.text(monthName(Number(month.key.slice(5)) - 1), right, base(0), SMALL, { bold: true, color: C.text, to: "right" });
          if (at) underlineUp(pen, from + wide * at, y + 6 + bars, line * 4);
        });
        pen.text("Total", x + FULL - PAD, base(0), SMALL, { bold: true, color: C.text, to: "right" });
        lines.forEach(({ name, color = C.ink, of, sum }, row) => {
          pen.text(name, x + PAD, base(row + 1), SMALL, { bold: true, color });
          months.forEach((month, at) => {
            const value = of(month);
            if (value === null || (!value && name !== "Balance")) return;
            const right = from + wide * (at + 1) - 4;
            if (name !== "Balance") return pen.text(rupees(value), right, base(row + 1), SMALL, { color, to: "right" });
            // Which side it is on must be seen on a grey print too.
            const side = drCr(value, kind);
            pen.text(side, right, base(row + 1), SMALL * 0.8, { color: sideColor(value), to: "right" });
            pen.text(rupees(value), right - textWidth(side, SMALL * 0.8) - 1.4, base(row + 1), SMALL, { bold: true, color: sideColor(value), to: "right" });
          });
          if (sum) pen.text(rupees(sum), x + FULL - PAD, base(row + 1), SMALL, { bold: true, color, to: "right" });
          underline(pen, x, y + 6 + bars + line * (row + 1), FULL);
        });
      },
      { box: true }
    ),
    strip(8, null),
  ];
}
const underlineUp = (pen: Pen, x: number, y: number, height: number) => pen.line(x, y, x, y + height, C.line, HAIR);

/** A statement of one book: its figures, its months and its Dr / Cr table, over its entries. */
export function singleBook(report: Report, book: Book): Part {
  const { kind, entries, opening, dr, cr } = bookFigures(book);
  const facts = bankFacts(book).map((fact) => fact.join(" "));
  const nothing = !entries.length && !some(book.balance);
  return {
    sections: [
      {
        title: partTitle({ id: "book-" + book.id, title: book.name, note: [report.groupName(book), ...facts].join(" · "), right: entryCount(entries.length), size: 15 }),
        rows: nothing
          ? [strip(rowHeight(1), (pen, x, y) => pen.text("No entries in this period", x, firstBase(y, SIZE), SIZE, { color: C.muted }))]
          : [
              figuresRow(
                [
                  { label: "Opening balance", value: sided(opening, kind), color: sideColor(opening) },
                  { label: "Dr", value: amount(dr) },
                  { label: "Cr", value: amount(cr) },
                  { label: "Closing balance", value: sided(book.balance, kind), color: sideColor(book.balance) },
                ],
                FULL,
                8.6
              ),
              strip(8, null),
              ...monthTable(book, kind, report.fy),
              ...sumTable(bookSummarySides(book, report.names, report.groupOf), { width: FULL, columns: 4, colours: report.colours }),
            ],
        keep: true,
      },
    ],
  };
}

import { headingOf, parseBankAmount } from "./parseStatement";
import type { PdfPage } from "./pdfText";

/**
 * A PDF has no table: only words and their places on the page. The headings
 * (Date, Withdrawal, Deposit …) give the columns, a line with an amount starts
 * an entry, and the lines around it hold the rest of its narration. Banks differ:
 *  - tight lines, long narration under its first line (HDFC);
 *  - ruled cells, the date broken over two lines, rows broken over pages (SBI, IOB);
 *  - everything in the middle of the row, so narration stands above too (ICICI).
 */

type Cell = { text: string; x0: number; x1: number; pieces?: Cell[] };
type Line = { y: number; size: number; cells: Cell[] };
type Column = { x0: number; x1: number; text: string; kind: ReturnType<typeof headingOf>; body0: number; body1: number };

const PICTURE = "This PDF is only a picture of a statement, there is no text in it to read. Download the statement from the bank's website or app.";
const NO_TABLE = "No statement table found in this PDF. It needs a heading row with Date and Withdrawal / Deposit (or Amount).";

/** Words of a page as lines, words of one cell joined. */
function linesOf(page: PdfPage): Line[] {
  const lines: Line[] = [];
  [...page.pieces]
    .sort((a, b) => a.y - b.y)
    .forEach((piece) => {
      const last = lines[lines.length - 1];
      const cell = { text: piece.text, x0: piece.x, x1: piece.x + piece.w };
      if (last && piece.y - last.y <= 0.35 * Math.min(piece.size, last.size)) last.cells.push(cell);
      else lines.push({ y: piece.y, size: piece.size, cells: [cell] });
    });
  lines.forEach((line) => {
    const joined: Cell[] = [];
    line.cells
      .sort((a, b) => a.x0 - b.x0)
      .forEach((cell) => {
        const last = joined[joined.length - 1];
        const gap = last ? cell.x0 - last.x1 : Infinity;
        if (last && gap <= 0.4 * line.size) {
          last.text += (gap > 0.12 * line.size ? " " : "") + cell.text;
          last.x1 = Math.max(last.x1, cell.x1);
          last.pieces!.push(cell);
        } else joined.push({ ...cell, pieces: [cell] });
      });
    line.cells = joined;
  });
  return lines;
}

const overlap = (a: { x0: number; x1: number }, b: { x0: number; x1: number }) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);

/** Headings may take up to four lines; words above each other belong together. */
function columnsOf(lines: Line[]): Column[] {
  const columns: Column[] = [];
  lines.forEach((line) =>
    line.cells.forEach((cell) => {
      const under = columns.filter((column) => overlap(column, cell) > 0);
      if (under.length === 1) {
        under[0].text += " " + cell.text;
        under[0].x0 = Math.min(under[0].x0, cell.x0);
        under[0].x1 = Math.max(under[0].x1, cell.x1);
      } else if (!under.length) columns.push({ ...cell, kind: null, body0: 0, body1: 0 });
    })
  );
  columns.sort((a, b) => a.x0 - b.x0);
  columns.forEach((column) => {
    column.kind = headingOf(column.text);
    column.body0 = column.x0;
    column.body1 = column.x1;
  });
  return columns;
}

/** The lines that name the most columns, and as few of them as will do. */
function findHeader(lines: Line[]): { columns: Column[]; end: number } | null {
  let best: { columns: Column[]; from: number; end: number; score: number } | null = null;
  for (let from = 0; from < lines.length; from += 1) {
    for (let to = from; to < Math.min(lines.length, from + 8); to += 1) {
      if (to > from && lines[to].y - lines[from].y > 5.5 * lines[from].size) break;
      const columns = columnsOf(lines.slice(from, to + 1));
      const kinds = new Set(columns.map((column) => column.kind).filter(Boolean));
      if (!(kinds.has("date") || kinds.has("valueDate")) || !(kinds.has("amount") || (kinds.has("out") && kinds.has("in")))) continue;
      const score = kinds.size - (to - from) / 100;
      if (score > (best?.score ?? 0)) best = { columns, from, end: to, score };
    }
  }
  if (!best) return null;
  // The last words of the headings, such as "(VALUE DATE)" or "(INR)".
  let { end } = best;
  const { columns, from } = best;
  while (
    end + 1 < lines.length &&
    lines[end + 1].y - lines[end].y <= 1.5 * lines[end].size &&
    lines[end + 1].cells.every((cell) => !/\d/.test(cell.text) && columns.some((column) => overlap(column, cell) > 0))
  ) {
    end += 1;
  }
  return { columns: end > best.end ? columnsOf(lines.slice(from, end + 1)) : columns, end };
}

/** The column a cell stands in: under its heading, else under what was found there before, else the nearest. */
function placeOf(cell: Cell, columns: Column[]): number {
  let at = -1;
  let most = 0;
  columns.forEach((column, i) => {
    const shared = overlap(column, cell);
    if (shared > most) [at, most] = [i, shared];
  });
  if (at >= 0) return at;
  columns.forEach((column, i) => {
    const shared = overlap({ x0: column.body0, x1: column.body1 }, cell);
    if (shared > most) [at, most] = [i, shared];
  });
  if (at >= 0) return at;
  let least = Infinity;
  columns.forEach((column, i) => {
    const away = Math.min(Math.abs(column.body0 - cell.x0), Math.abs(column.body1 - cell.x1));
    if (away < least) [at, least] = [i, away];
  });
  return at;
}

const MONEY = new Set(["out", "in", "amount", "balance"]);

/** What comes out, whatever the bank calls its columns and in whatever order they stand. */
const HEADS = { date: "Date", valueDate: "Value Date", text: "Narration", out: "Withdrawal", in: "Deposit", amount: "Amount", side: "Dr / Cr", balance: "Balance" };
const KINDS = Object.keys(HEADS) as (keyof typeof HEADS)[];

type Part = { y: number; size: number; texts: string[]; wide: boolean; starts: boolean };

export function pdfRows(pages: PdfPage[]): string[][] {
  if (!pages.some((page) => page.pieces.length)) throw new Error(PICTURE);

  let columns: Column[] | null = null;
  const sheets: { parts: Part[]; top: number | null }[] = [];
  pages.forEach((page) => {
    const lines = linesOf(page);
    const header = findHeader(lines);
    if (header) columns = header.columns;
    if (!columns) return;
    const use = columns;
    const body = lines.slice(header ? header.end + 1 : 0).map((line) => ({
      ...line,
      // Words of two columns can stand so close that they looked like one cell.
      cells: line.cells.flatMap((cell) => (use.filter((column) => overlap(column, cell) > 0).length > 1 ? cell.pieces! : [cell])),
    }));
    // First what stands clearly under one heading: it shows how wide each column is.
    body.forEach((line) =>
      line.cells.forEach((cell) => {
        const under = use.filter((column) => overlap(column, cell) > 0);
        if (under.length !== 1) return;
        under[0].body0 = Math.min(under[0].body0, cell.x0);
        under[0].body1 = Math.max(under[0].body1, cell.x1);
      })
    );
    sheets.push({
      top: header ? lines[header.end].y : null,
      parts: body.map((line) => {
        const texts = KINDS.map(() => "");
        line.cells.forEach((cell) => {
          const { kind } = use[placeOf(cell, use)];
          if (!kind) return;
          const at = KINDS.indexOf(kind);
          texts[at] = texts[at] ? `${texts[at]} ${cell.text}` : cell.text;
        });
        return {
          y: line.y,
          size: line.size,
          texts,
          // A sentence right across the table is a footer.
          wide: line.cells.some((cell) => use.filter((column) => overlap(column, cell) > 0).length > 2),
          starts: KINDS.some((kind, i) => MONEY.has(kind) && /\d\.\d{2}\b/.test(texts[i]) && parseBankAmount(texts[i]) !== null),
        };
      }),
    });
  });
  if (!columns) throw new Error(NO_TABLE);

  /** Lines between two entries: up to the widest gap they belong to the upper one. */
  const split = (between: Part[], upper: number, lower: number) => {
    const at = [upper, ...between.map((part) => part.y), lower];
    const gaps = at.slice(1).map((y, i) => y - at[i]);
    const most = Math.max(...gaps);
    // All gaps alike: narration only ever stands under its first line.
    if (most < 1.2 * Math.min(...gaps)) return between.length;
    return gaps.indexOf(most);
  };
  const centred = sheets.some(({ parts }) => {
    const starts = parts.map((part, i) => (part.starts ? i : -1)).filter((i) => i >= 0);
    return starts.slice(1).some((to, i) => {
      const between = parts.slice(starts[i] + 1, to);
      return between.length > 0 && split(between, parts[starts[i]].y, parts[to].y) < between.length;
    });
  });

  type Entry = { parts: Part[] };
  const entries: Entry[] = [];
  /** Adds what follows without a jump; a footer far below stays out. */
  const add = (entry: Entry | undefined, parts: Part[], from: number | null) => {
    if (!entry) return;
    let last = from;
    for (const part of parts) {
      if (part.wide || (last !== null && part.y - last > 2.2 * part.size)) return;
      entry.parts.push(part);
      last = part.y;
    }
  };
  sheets.forEach(({ parts, top }) => {
    const starts = parts.map((part, i) => (part.starts ? i : -1)).filter((i) => i >= 0);
    if (!starts.length) return;
    // Above the first entry of a page: the rest of the page before, or its own upper half.
    const above = parts.slice(0, starts[0]).filter((part) => !part.wide);
    let own = 0;
    if (centred) while (own < above.length && (above[above.length - own]?.y ?? parts[starts[0]].y) - above[above.length - own - 1].y <= 1.7 * parts[starts[0]].size) own += 1;
    const rest = above.slice(0, above.length - own);
    const near = rest.length && (top === null || rest[0].y - top <= 4 * rest[0].size) ? rest : [];
    add(entries[entries.length - 1], near, null);
    starts.forEach((start, n) => {
      const entry: Entry = { parts: [parts[start]] };
      const upper = n ? parts.slice(starts[n - 1] + 1, start) : [];
      const cut = n ? split(upper, parts[starts[n - 1]].y, parts[start].y) : 0;
      if (n) add(entries[entries.length - 1], upper.slice(0, cut), parts[starts[n - 1]].y);
      entry.parts.unshift(...(n ? upper.slice(cut).filter((part) => !part.wide) : above.slice(above.length - own)));
      entries.push(entry);
    });
    const end = starts[starts.length - 1];
    add(entries[entries.length - 1], parts.slice(end + 1), parts[end].y);
  });

  // Lines all cut at the same length were cut inside words; others broke at a space.
  const hard = KINDS.map((_, i) => {
    const full = entries.flatMap((entry) => entry.parts.map((part) => part.texts[i]).filter(Boolean).slice(0, -1)).map((text) => text.length);
    const longest = Math.max(0, ...full);
    return longest > 12 && full.length > 2 && full.filter((length) => longest - length <= 1).length >= 0.8 * full.length;
  });
  const join = (texts: string[], i: number) =>
    texts.filter(Boolean).reduce((whole, text) => whole + (whole && !hard[i] && !/[-/]$/.test(whole) ? " " : "") + text, "");
  return [
    KINDS.map((kind) => HEADS[kind]),
    ...entries.map((entry) => KINDS.map((_, i) => join(entry.parts.map((part) => part.texts[i]), i).trim())),
  ];
}

import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";

dayjs.extend(customParseFormat);

/** One line of a bank statement. CR = money came in, DR = money went out. */
export type BankLine = {
  id: string;
  date: Date;
  description: string;
  type: "CR" | "DR";
  amount: number;
  balance?: number;
};

type Column = "date" | "valueDate" | "text" | "out" | "in" | "amount" | "side" | "balance";

/** What a column heading means. Banks word these differently. */
export function headingOf(raw: string): Column | null {
  const text = raw.toLowerCase().replace(/[^a-z/]+/g, " ").trim();
  if (!text || text.length > 60) return null;
  if (/balance/.test(text)) return "balance";
  // One column for both, each amount with its own Dr or Cr.
  if (/withdraw.*deposit|deposit.*withdraw|amount.*\b(dr|debit)\b.*\b(cr|credit)\b|amount.*\b(cr|credit)\b.*\b(dr|debit)\b/.test(text)) return "amount";
  if (/(\bcr|credit)\s*\/\s*(dr\b|debit)|(\bdr|debit)\s*\/\s*(cr\b|credit)|^type$|transaction type|txn type/.test(text)) return "side";
  if (/withdraw|debit|^dr\b|\bdr$|paid out|money out/.test(text)) return "out";
  if (/deposit|credit|^cr\b|\bcr$|paid in|money in/.test(text)) return "in";
  if (/value.*\b(date|dt)\b/.test(text)) return "valueDate";
  if (/\bdate\b|\bdt\b/.test(text)) return "date";
  if (/amount|\bamt\b/.test(text)) return "amount";
  if (/narration|description|particular|remark|detail/.test(text)) return "text";
  return null;
}

const DATE_FORMATS = [
  "YYYY-MM-DD",
  "DD/MM/YYYY", "D/M/YYYY", "DD/MM/YY", "D/M/YY",
  "DD MMM YYYY", "D MMM YYYY", "DD MMM YY", "D MMM YY",
  "DD/MMM/YYYY", "DD/MMM/YY",
];

/** Indian order, day first. Time after the date is dropped. */
export function parseBankDate(raw: string): Date | null {
  const text = raw
    .trim()
    // "03-May-26 (03-May-26)": the value date stands behind in brackets.
    .replace(/\s*\(.*$/, "")
    .replace(/[T ]\d{1,2}:\d{2}.*$/, "")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  const titled = text.replace(/[A-Za-z]+/g, (m) => m[0].toUpperCase() + m.slice(1, 3).toLowerCase());
  const tries = /^\d{4}-/.test(titled) ? [titled] : [titled.replace(/[-.]/g, "/"), titled.replace(/[-.]/g, " ")];
  for (const value of tries) {
    const parsed = dayjs(value, DATE_FORMATS, true);
    if (parsed.isValid()) return parsed.toDate();
  }
  return null;
}

/** "1,234.50 Cr", "₹ 500", "(250)" → amount and the side written next to it. */
export function parseBankAmount(raw: string): { value: number; side?: "CR" | "DR" } | null {
  const text = raw.trim();
  if (!text) return null;
  const side = /\bcr\.?\s*\)?$|\d\s*cr\b/i.test(text) ? "CR" : /\bdr\.?\s*\)?$|\d\s*dr\b/i.test(text) ? "DR" : undefined;
  const digits = text.replace(/(inr|rs\.?|₹|cr\.?|dr\.?|,|\s|[()+])/gi, "");
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(digits)) return null;
  const negative = /^\(.*\)$/.test(text.replace(/\s*(cr|dr)\.?$/i, ""));
  const value = Number(digits);
  return { value: negative ? -Math.abs(value) : value, side };
}

function findColumns(rows: string[][]) {
  let best: { index: number; columns: Partial<Record<Column, number>>; score: number } | null = null;
  rows.slice(0, 80).forEach((row, index) => {
    const columns: Partial<Record<Column, number>> = {};
    row.forEach((cell, at) => {
      const kind = headingOf(cell);
      if (kind && columns[kind] === undefined) columns[kind] = at;
    });
    const hasDate = columns.date !== undefined || columns.valueDate !== undefined;
    const hasAmount =
      columns.amount !== undefined || (columns.out !== undefined && columns.in !== undefined);
    const score = Object.keys(columns).length;
    if (hasDate && hasAmount && (!best || score > best.score)) {
      best = { index, columns, score };
    }
  });
  return best as { index: number; columns: Partial<Record<Column, number>> } | null;
}

export type ParsedStatement = {
  lines: BankLine[];
  /** Rows with an amount that could not be read, as row numbers in the file. */
  skipped: number[];
};

/** Turn the cells of any common Indian bank statement into lines. */
export function parseStatementRows(rows: string[][]): ParsedStatement {
  const header = findColumns(rows);
  if (!header) {
    throw new Error(
      "No statement table found. The file needs a heading row with Date and Withdrawal / Deposit (or Amount)."
    );
  }
  const { columns } = header;
  const read = (row: string[], column: Column) => {
    const at = columns[column];
    const text = at === undefined ? "" : (row[at] ?? "").trim();
    // A dash stands for an empty cell.
    return /^[-–—]+$/.test(text) ? "" : text;
  };
  const lines: BankLine[] = [];
  const skipped: number[] = [];

  rows.slice(header.index + 1).forEach((row, offset) => {
    const rowNumber = header.index + offset + 2;
    const dateText = read(row, "date") || read(row, "valueDate");
    const date = parseBankDate(dateText);
    if (!date) {
      // Totals, page headings and wrapped narration have no date; a broken date is reported.
      if (/\d[-/. ]+[a-z0-9]+[-/., ]+\d{2}/i.test(dateText) && (read(row, "in") || read(row, "out") || read(row, "amount"))) {
        skipped.push(rowNumber);
      }
      return;
    }
    const out = parseBankAmount(read(row, "out"));
    const into = parseBankAmount(read(row, "in"));
    let type: "CR" | "DR" | null = null;
    let amount = 0;
    if (into && into.value !== 0 && !(out && out.value !== 0)) {
      type = into.value > 0 ? "CR" : "DR";
      amount = Math.abs(into.value);
    } else if (out && out.value !== 0 && !(into && into.value !== 0)) {
      // Some banks print withdrawals as minus amounts; they are still withdrawals.
      type = "DR";
      amount = Math.abs(out.value);
    } else if (columns.amount !== undefined) {
      const single = parseBankAmount(read(row, "amount"));
      if (single && single.value !== 0) {
        const word = read(row, "side").toLowerCase();
        const side = /^(cr|credit|c|deposit)/.test(word)
          ? "CR"
          : /^(dr|debit|d|withdraw)/.test(word)
            ? "DR"
            : single.side;
        // With no Cr / Dr anywhere, only a minus sign tells money out.
        type = side ?? (single.value < 0 ? "DR" : "CR");
        amount = Math.abs(single.value);
      }
    }
    if (!type) {
      if (read(row, "in") || read(row, "out") || read(row, "amount")) {
        const zero = [into, out].some((cell) => cell?.value === 0);
        if (!zero) skipped.push(rowNumber);
      }
      return;
    }
    const balance = parseBankAmount(read(row, "balance"));
    lines.push({
      id: `line-${rowNumber}`,
      date,
      description: read(row, "text").replace(/\s+/g, " "),
      type,
      amount: Math.round(amount * 100) / 100,
      balance: balance
        ? balance.side === "DR" ? -Math.abs(balance.value) : balance.value
        : undefined,
    });
  });

  return { lines, skipped };
}

/**
 * Lines whose balance does not follow from the one before: an amount or a side
 * was read wrong there. Some banks print the newest line first.
 */
export function balanceBreaks(lines: BankLine[]): BankLine[] {
  const breaks = (list: BankLine[]) =>
    list.filter((line, i) => {
      const before = list[i - 1]?.balance;
      if (before === undefined || line.balance === undefined) return false;
      return Math.abs(before + (line.type === "CR" ? line.amount : -line.amount) - line.balance) > 0.011;
    });
  const down = breaks(lines);
  if (!down.length) return down;
  const up = breaks([...lines].reverse());
  return up.length < down.length ? up : down;
}

/** Some banks print the newest line first: turned round, entries made from the lines stand in the order they happened. */
export function oldestFirst(lines: BankLine[]): BankLine[] {
  return lines.length && lines[0].date > lines[lines.length - 1].date ? [...lines].reverse() : lines;
}

/** CSV or tab-separated text, with quoted cells. */
export function splitDelimited(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const sample = clean.split(/\r?\n/).slice(0, 60).join("\n");
  const count = (mark: string) => sample.split(mark).length;
  const mark = [",", "\t", ";", "|"].reduce((a, b) => (count(b) > count(a) ? b : a));
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell.trim() === "") {
      quoted = true;
      cell = "";
    } else if (ch === mark) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

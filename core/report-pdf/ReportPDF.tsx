import { fireDateString } from "@/schema-utils";
import { Document, Link, Page, Text, View } from "@react-pdf/renderer";
import React from "react";
import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";
import {
  BALANCE_SHEET_GROUP_ID,
  CAPITAL_ACCOUNT_GROUP_ID,
  statementWatch,
} from "../group/_schema";
import { transfersOf, type AccountTransfer } from "../book/accountTransfers";
import { drCr, kindOfRecord, toBy } from "../utils/drcr";
import { ifscLabel } from "../utils/ifsc";
import { alphabetical, byName } from "../utils/sortOrder";
import { Book, BookEntry } from "../voucher/_schema";
import type { WatchBookOrGroup } from "./statementLines";
import { notePdfIndexPage, pdfIndexPageLabel } from "./pdfIndex";
import { HeadEntry, Line, flatten, groupedStatementSides } from "./statementLines";
import { CardSection, fillCards } from "./cardFill";
import { GAP, Region, Row, Section, fillColumns, fillRegions, breakLines, lineCount, sectionHeight, textWidth } from "./pageFill";
import { bookSummarySides, combinedParts, combinedSummary, entryWords } from "./bookSummary";

/** What goes into one PDF. Built by the download dialog. */
export type ReportConfig = {
  title: string;
  /** Balance Sheet and Capital A/c. */
  statements: boolean;
  /** Statements of groups marked "summarize". */
  summaries: boolean;
  /** Books to print, in this order: ledgers first, then accounts. */
  bookIds: string[];
  /** true: every entry of each book. false: one closing-balance list. */
  entries: boolean;
  /**
   * T-accounts before the entries: all books as one (combined), then one for each
   * book (separate). `nested`: every entry under its head in the combined ones.
   */
  bookSummary?: { separate: boolean; combined: boolean; nested?: boolean };
  /** Contents with page numbers; left out only when false. */
  index?: boolean;
  /** Entries between accounts, for the accounts in `bookIds`, at the end. */
  transfers?: boolean;
};

export const FULL_REPORT: Omit<ReportConfig, "bookIds"> = {
  title: "Annual report",
  statements: true,
  summaries: true,
  entries: true,
};

type FullFY = FY & { company: Company };

/* ------------------------------------------------------------------ */
/* Look                                                               */
/* ------------------------------------------------------------------ */

const C = {
  ink: "#27272A",
  text: "#3F3F46",
  muted: "#71717A",
  faint: "#A1A1AA",
  line: "#E4E4E7",
  soft: "#F4F4F5",
  zebra: "#FAFAFA",
  outline: "#52525B",
  green: "#15803D",
  red: "#B42318",
};

const twoPaise = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
  signDisplay: "never",
});
const amount = (value: number) => twoPaise.format(value);

const entryCount = (entries: unknown[]) => `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;
const sided = (value: number, kind: "account" | "ledger") => `${amount(value)} ${drCr(value, kind)}`;
const sideColor = (value: number) => (value >= 0 ? C.green : C.red);

function Dest({ id, children, style }: { id: string; children: string; style: Record<string, unknown> }) {
  return (
    <View style={{ flexGrow: (style as { flexGrow?: number }).flexGrow ?? 0, flexShrink: 1 }}>
      <View render={({ pageNumber }) => { notePdfIndexPage(id, pageNumber); return null; }} />
      <Text id={id} {...({ bookmark: children } as object)} style={{ ...style, flexGrow: 0 } as never}>{children}</Text>
    </View>
  );
}

/* Everything is drawn in strips of a known height, so pages can be filled
   exactly: no table is cut that fits on a page, and little paper stays empty. */
type R = Row<React.ReactNode>;
type S = Section<React.ReactNode>;

const FONT = 7.6;
const LINE = 9.8;
const PAGE = { width: 595.28, height: 841.89, top: 28, bottom: 32, side: 30 };
/** A little less than the page, so rounding never spills a line. */
const PAGE_HEIGHT = PAGE.height - PAGE.top - PAGE.bottom - 3;
const FULL = PAGE.width - PAGE.side * 2;
const GUTTER = 16;
const COLUMN = (FULL - GUTTER) / 2;

const strip = (h: number, node: React.ReactNode, extra: Partial<R> = {}): R => ({ h, node, ...extra });

const eyebrowText = { fontSize: 6.2, color: C.muted, letterSpacing: 0.9, textTransform: "uppercase" as const };
const headText = { fontSize: 6.2, letterSpacing: 0.6, textTransform: "uppercase" as const, color: C.muted, fontWeight: "bold" as const };
const rowLine = { flexDirection: "row" as const, paddingHorizontal: 5, paddingTop: 2, height: "100%", borderBottomWidth: 0.5, borderBottomColor: C.line };
const headLine = { flexDirection: "row" as const, paddingHorizontal: 5, alignItems: "center" as const, height: "100%", backgroundColor: C.soft };
const totalLine = { flexDirection: "row" as const, paddingHorizontal: 5, paddingTop: 3, height: "100%", borderTopWidth: 0.8, borderTopColor: C.faint };
const HEAD = 14;
const TOTAL = 16;
const rowHeight = (lines: number) => lines * LINE + 4;

function sectionTitle({ id, eyebrow, title, right }: { id?: string; eyebrow: string; title: string; right?: string }): R {
  return strip(
    30,
    <View>
      <Text style={eyebrowText}>{eyebrow}</Text>
      <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
        {id ? (
          <Dest id={id} style={{ fontSize: 13, fontWeight: "bold", color: C.ink, flexGrow: 1 }}>{title}</Dest>
        ) : (
          <Text style={{ fontSize: 10, fontWeight: "bold", color: C.ink, flexGrow: 1 }}>{title + " (continued)"}</Text>
        )}
        <Text style={{ flexGrow: 1 }} />
        {right ? <Text style={{ fontSize: 7.5, color: C.muted }}>{right}</Text> : null}
      </View>
    </View>
  );
}
const titles = (props: { id: string; eyebrow: string; title: string; right?: string }) => ({
  title: sectionTitle(props),
  again: sectionTitle({ ...props, id: undefined }),
});

/* ------------------------------------------------------------------ */
/* Cover and contents                                                 */
/* ------------------------------------------------------------------ */

function cover(fy: FullFY, config: ReportConfig): S {
  const assets = fy.accounts.filter((b) => b.balance > 0).reduce((s, b) => s + b.balance, 0);
  const liabilities = fy.accounts.filter((b) => b.balance < 0).reduce((s, b) => s + b.balance, 0);
  const figures = [
    { label: "Total assets", value: sided(assets, "account"), color: C.green },
    { label: "Outside liabilities", value: sided(liabilities, "account"), color: C.red },
    { label: "Opening capital", value: sided(fy.capitalBackForward, "ledger"), color: sideColor(fy.capitalBackForward) },
    { label: "Closing capital", value: sided(fy.capitalCarryFoward, "ledger"), color: sideColor(fy.capitalCarryFoward) },
  ];
  const band = strip(
    48,
    <View style={{ height: 48, justifyContent: "center", backgroundColor: C.soft, borderWidth: 1, borderColor: C.line, borderRadius: 5, paddingHorizontal: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
        <Text style={{ flexGrow: 1, flexShrink: 1, fontSize: 16, lineHeight: 1.2, fontWeight: "bold", color: C.ink }}>{fy.company.name}</Text>
        <Text style={{ fontSize: 7, letterSpacing: 1, color: C.muted, textTransform: "uppercase" }}>{config.title}</Text>
      </View>
      <Text style={{ fontSize: 8, color: C.muted, marginTop: 3 }}>
        {`Financial year ${fy.name}  ·  ${fireDateString(fy.fyStart)} to ${fireDateString(fy.fyEnd)}`}
        {fy.company.panCard ? `  ·  PAN ${fy.company.panCard}` : ""}
      </Text>
    </View>
  );
  // The whole firm's figures belong with its statements, not on a book sent to a party.
  if (!config.statements) return { rows: [band], keep: true };
  return {
    keep: true,
    rows: [
      band,
      strip(
        38,
        <View style={{ flexDirection: "row", gap: 6, marginTop: 6, height: 32 }}>
          {figures.map((f) => (
            <View key={f.label} style={{ flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 4, paddingHorizontal: 7, justifyContent: "center" }}>
              <Text style={{ fontSize: 6, color: C.muted, textTransform: "uppercase", letterSpacing: 0.6 }}>{f.label}</Text>
              <Text style={{ fontSize: 9.5, fontWeight: "bold", color: f.color, marginTop: 1 }}>{f.value}</Text>
            </View>
          ))}
        </View>
      ),
    ],
  };
}

type IndexEntry = { id: string; label: string; note?: string };

function contentsSection(sections: { title: string; entries: IndexEntry[] }[]): S {
  const cell = (entry?: IndexEntry) =>
    entry ? (
      <Link src={"#" + entry.id} style={{ textDecoration: "none", color: C.text, width: COLUMN }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
          <Text style={{ maxWidth: "78%", maxLines: 1, textOverflow: "ellipsis" as const }}>
            {entry.label}
            {entry.note ? <Text style={{ color: C.muted }}>{"   " + entry.note}</Text> : null}
          </Text>
          <View style={{ flexGrow: 1, borderBottomWidth: 0.6, borderBottomStyle: "dotted", borderBottomColor: C.faint, marginHorizontal: 4, marginBottom: 2 }} />
          {/* Filled from the first render pass (the worker renders twice). */}
          <Text style={{ width: 18, textAlign: "right", fontWeight: "bold" }}>{pdfIndexPageLabel(entry.id)}</Text>
        </View>
      </Link>
    ) : null;
  const rows: R[] = [];
  sections.filter((s) => s.entries.length).forEach((section) => {
    const lines = Math.ceil(section.entries.length / 2);
    for (let i = 0; i < lines; i += 1) {
      const pair = (
        <View style={{ flexDirection: "row", gap: GUTTER }}>
          {cell(section.entries[i])}
          {cell(section.entries[i + lines])}
        </View>
      );
      // The section's name stays with its first line.
      rows.push(i ? strip(12, pair) : strip(25, <View><Text style={{ ...eyebrowText, marginTop: 4, marginBottom: 1 }}>{section.title}</Text>{pair}</View>));
    }
  });
  return { title: strip(15, <Text style={{ fontSize: 10.5, fontWeight: "bold", color: C.ink }}>Contents</Text>), rows };
}

/* ------------------------------------------------------------------ */
/* T-statements (Balance Sheet, Capital A/c, group summaries)         */
/* ------------------------------------------------------------------ */

type TextLook = { fontWeight?: "bold" | "normal"; color?: string; fontSize?: number; letterSpacing?: number; textTransform?: "uppercase" };
const Divider = ({ strong }: { strong?: boolean }) => <View style={{ width: 1, height: "100%", backgroundColor: strong ? C.outline : C.line }} />;
const sideBorders = { flexDirection: "row" as const, height: "100%", borderLeftWidth: 1, borderRightWidth: 1, borderColor: C.line };
/** Amounts of a group's books stand this far left of the subtotals. */
const INSET = 58;
/** One side of a T-statement: the paper less its two borders and the line between. */
const SIDE = (FULL - 3) / 2;
/** A line with nothing in it only takes paper. */
const withAmount = (lines: Line[]) => lines.filter((line) => Math.abs(line.balance) > 0.004);

/** Both sides are drawn row by row, so lines and totals always line up. `strong`: a strong line around and between them. */
function tTable({ drHeading, crHeading, left, right, leftTotal, rightTotal, strong = false }: { drHeading: string; crHeading: string; left: Line[]; right: Line[]; leftTotal: number; rightTotal: number; strong?: boolean }): R[] {
  const cell = (style: object, name: string, value: string, text: TextLook) => (
    <View style={{ flexDirection: "row", width: SIDE, paddingHorizontal: 6, ...style }}>
      <Text style={{ flex: 1, paddingRight: 6, ...text }}>{name}</Text>
      <Text style={text}>{value}</Text>
    </View>
  );
  const lineCell = (line?: Line) =>
    cell(
      // As on the Statements page: a group's heading with its subtotal, its books set in under it.
      line?.level === "item" ? { paddingTop: 2, paddingLeft: 15, paddingRight: 6 + INSET } : { paddingTop: 2, backgroundColor: line?.level === "group" ? C.soft : undefined },
      line?.name ?? " ",
      line ? amount(line.balance) : "",
      line?.level === "item"
        ? { color: C.muted }
        : { fontWeight: line?.bold || line?.level ? "bold" : "normal", color: line?.bold || line?.level ? C.ink : C.text }
    );
  const linesOf = (line?: Line) =>
    line ? lineCount(line.name, FONT, FULL / 2 - 22 - (line.level === "item" ? 9 + INSET : 0) - textWidth(amount(line.balance), FONT, true), line.bold || line.level === "group" ? line.name.length : 0) : 1;
  const head = strip(
    HEAD,
    <View style={{ ...sideBorders, backgroundColor: C.soft, borderTopWidth: 1 }}>
      {cell({ paddingTop: 3 }, drHeading, "Amount ₹", headText)}
      <Divider strong={strong} />
      {cell({ paddingTop: 3 }, crHeading, "Amount ₹", headText)}
    </View>,
    { box: strong }
  );
  const rows = Array.from({ length: Math.max(left.length, right.length) }, (_, i) =>
    strip(
      rowHeight(Math.max(linesOf(left[i]), linesOf(right[i]))),
      <View style={{ ...sideBorders, borderBottomWidth: 0.5 }}>
        {lineCell(left[i])}
        <Divider strong={strong} />
        {lineCell(right[i])}
      </View>,
      { head, box: strong }
    )
  );
  const bold = { fontWeight: "bold" as const, color: C.ink };
  rows.push(
    strip(
      TOTAL,
      <View style={{ ...sideBorders, borderTopWidth: 0.8, borderTopColor: C.faint, borderBottomWidth: 1.4, borderBottomColor: C.faint }}>
        {cell({ paddingTop: 2.5 }, "Total", amount(leftTotal), bold)}
        <Divider strong={strong} />
        {cell({ paddingTop: 2.5 }, "Total", amount(rightTotal), bold)}
      </View>,
      { head, box: strong }
    )
  );
  return rows;
}

function tStatement({
  id,
  eyebrow,
  title,
  watch,
  extra = [],
  drHeading,
  crHeading,
  crForwardLabel,
  drForwardLabel,
  net,
}: {
  id: string;
  eyebrow: string;
  title: string;
  watch: WatchBookOrGroup[];
  extra?: Line[];
  drHeading: string;
  crHeading: string;
  crForwardLabel: string;
  drForwardLabel: string;
  /** Group summaries: no transfer line, net balance below instead. */
  net?: "account" | "ledger";
}): S {
  const { difference, left, right, leftTotal, rightTotal } = groupedStatementSides(watch, {
    extra,
    crForwardLabel,
    drForwardLabel,
    net: !!net,
    force: !!net,
  });
  const rows = tTable({ drHeading, crHeading, left, right, leftTotal, rightTotal });
  if (net) {
    rows.push(
      strip(
        18,
        <View style={{ flexDirection: "row", alignItems: "center", height: 15, marginTop: 3, paddingHorizontal: 6, backgroundColor: C.soft, borderRadius: 3 }}>
          <Text style={{ ...headText, flex: 1 }}>Net balance</Text>
          <Text style={{ fontWeight: "bold", color: sideColor(difference) }}>{sided(difference, net)}</Text>
        </View>,
        { head: rows[0].head }
      )
    );
  }
  return { ...titles({ id, eyebrow, title }), rows, keep: true };
}

/* ------------------------------------------------------------------ */
/* Book statements                                                    */
/* ------------------------------------------------------------------ */

function bookFigures(book: Book) {
  const kind = kindOfRecord(book.recordType);
  const entries = book.transactions as BookEntry[];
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
    if (drCr(t.type === "CR" ? 1 : -1, kind) === "Dr") dr += t.amount;
    else cr += t.amount;
  });
  return { kind, entries: rest, opening, dr, cr };
}

function bookTitle(book: Book, groupName: string, id: string, width: number): R {
  const { kind, entries, opening, dr, cr } = bookFigures(book);
  const closing = "₹ " + sided(book.balance, kind);
  const nameLines = lineCount(book.name, 11, width - textWidth(closing, 10, true) - 8, book.name.length);
  const facts = [
    `Opening ${sided(opening, kind)}`,
    `Debits ${amount(dr)}`,
    `Credits ${amount(cr)}`,
    entryCount(entries),
    "accountNumber" in book && book.accountNumber ? `A/c no. ${String(book.accountNumber)}` : "",
    "ifscCode" in book && book.ifscCode ? `IFSC ${ifscLabel(String(book.ifscCode))}` : "",
  ].filter(Boolean).join("   ");
  const factLines = lineCount(facts, 6.5, width);
  const h = 13 + nameLines * 14 + factLines * 8.5 + 4;
  return strip(
    h,
    <View>
      <View style={{ height: 11 + nameLines * 14, borderBottomWidth: 1, borderBottomColor: C.faint }}>
        <Text style={{ ...eyebrowText, maxLines: 1 } as never}>
          {kind === "account" ? "Account" : "Ledger"} · {groupName}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
          <View style={{ flex: 1, paddingRight: 6 }}>
            <Dest id={id} style={{ fontSize: 11, lineHeight: 1.25, fontWeight: "bold", color: C.ink }}>{book.name}</Dest>
          </View>
          <Text style={{ fontSize: 10, lineHeight: 1.3, fontWeight: "bold", color: sideColor(book.balance) }}>{closing}</Text>
        </View>
      </View>
      <Text style={{ fontSize: 6.5, lineHeight: 1.3, color: C.muted, marginTop: 2 }}>{facts}</Text>
    </View>
  );
}

/** Summary of one book: its other books on the Dr and Cr side, net. */
function bookSummarySection(book: Book, names: Map<string, string>, groupName: string, id: string): S {
  const sides = bookSummarySides(book, names);
  return {
    keep: true,
    title: bookTitle(book, groupName, id, FULL),
    again: sectionTitle({ eyebrow: "Summary", title: book.name }),
    rows: book.transactions.length || Math.abs(book.balance || 0) > 0.004
      ? tTable({ drHeading: "Dr · net amounts", crHeading: "Cr · net amounts", ...sides, left: withAmount(sides.left), right: withAmount(sides.right) })
      : [strip(14, <Text style={{ color: C.muted }}>No entries in this period.</Text>)],
  };
}

const DATE = 35;
/** A short book is moved to the next column whole; a long one runs on. */
const SHORT_BOOK = 170;

/** Every entry of one book, drawn in one column of the page. */
function bookEntriesSection(book: Book, names: Map<string, string>, groupName: string, bare: boolean): S {
  const { kind, entries, opening, dr, cr } = bookFigures(book);
  const widest = (texts: string[], least: number) => Math.max(least, ...texts.map((t) => textWidth(t, FONT, true))) + 5;
  const sum = `${amount(Math.max(dr, cr))} Dr`;
  const amountWidth = widest([...entries.map((t) => `${amount(t.amount)} Dr`), sum], 44);
  const balanceWidth = widest([...entries.map((t) => sided(t.nextBalance, kind)), sided(opening, kind)], 48);
  // The entry's number in its book, as on screen.
  const numberWidth = Math.max(8, ...entries.map((t) => textWidth(String(t.serial), FONT))) + 5;
  const textSpace = COLUMN - 10 - numberWidth - DATE - amountWidth - balanceWidth;

  const head = strip(
    HEAD,
    <View style={headLine}>
      <Text style={{ ...headText, width: numberWidth }}>#</Text>
      <Text style={{ ...headText, width: DATE }}>Date</Text>
      <Text style={{ ...headText, flex: 1 }}>Particulars</Text>
      <Text style={{ ...headText, width: amountWidth, textAlign: "right" }}>Dr / Cr</Text>
      <Text style={{ ...headText, width: balanceWidth, textAlign: "right" }}>Balance</Text>
    </View>,
    { box: true }
  );
  const rows: R[] = [];
  if (Math.abs(opening) > 0.004) {
    rows.push(
      strip(
        rowHeight(1),
        <View style={rowLine}>
          <Text style={{ width: numberWidth + DATE }} />
          <Text style={{ flex: 1, fontWeight: "bold" }}>Opening balance</Text>
          <Text style={{ width: balanceWidth, textAlign: "right", fontWeight: "bold", color: sideColor(opening) }}>{sided(opening, kind)}</Text>
        </View>,
        { head, box: true }
      )
    );
  }
  entries.forEach((t, index) => {
    const side = drCr(t.type === "CR" ? 1 : -1, kind);
    const otherId = t.primaryBook === book.id ? (t as { secondaryBook?: string }).secondaryBook : t.primaryBook;
    const other = (otherId && names.get(otherId)) || (t.primaryBookType === "capital" ? "Capital A/c" : "—");
    const note = t.particular ? " · " + t.particular : "";
    // Broken here, not by the PDF library: the row is exactly as high as its text.
    const text = breakLines(`${toBy(side)} ${other}${note}`, FONT, textSpace, other.length + 3, 3);
    const part = (from: number, to?: number) => text.slice(from, to).join("");
    const lines = part(0).split("\n").length;
    rows.push(
      strip(
        rowHeight(lines),
        <View style={{ ...rowLine, backgroundColor: index % 2 ? C.zebra : "#fff" }}>
          <Text style={{ width: numberWidth, color: C.muted }}>{String(t.serial)}</Text>
          <Text style={{ width: DATE, color: C.muted }}>{fireDateString(t.date)}</Text>
          <View style={{ flex: 1 }}>
            <Text>
              <Text style={{ color: C.muted }}>{part(0, 3)}</Text>
              <Text style={{ fontWeight: "bold" }}>{part(3, 3 + other.length)}</Text>
              {note ? <Text style={{ color: C.muted }}>{part(3 + other.length)}</Text> : null}
            </Text>
          </View>
          <Text style={{ width: amountWidth, textAlign: "right" }}>{`${amount(t.amount)} ${side}`}</Text>
          <Text style={{ width: balanceWidth, textAlign: "right", fontWeight: "bold", color: sideColor(t.nextBalance) }}>{sided(t.nextBalance, kind)}</Text>
        </View>,
        { head, box: true }
      )
    );
  });
  const both = dr > 0 && cr > 0;
  const total = (label: string, value: number, side: "Dr" | "Cr", closing: boolean) => (
    <View style={{ flexDirection: "row" }}>
      <Text style={{ flex: 1, paddingLeft: numberWidth + DATE, fontWeight: "bold" }}>{label}</Text>
      <Text style={{ width: amountWidth, textAlign: "right", fontWeight: "bold" }}>{`${amount(value)} ${side}`}</Text>
      <Text style={{ width: balanceWidth, textAlign: "right", fontWeight: "bold", color: sideColor(book.balance) }}>{closing ? sided(book.balance, kind) : ""}</Text>
    </View>
  );
  const foot = entries.length
    ? strip(
        both ? TOTAL + LINE : TOTAL,
        <View style={{ ...totalLine, flexDirection: "column" }}>
          {both ? total("Total Dr", dr, "Dr", false) : null}
          {both ? total("Total Cr", cr, "Cr", true) : total("Total", dr || cr, dr ? "Dr" : "Cr", true)}
        </View>,
        { box: true }
      )
    : undefined;
  if (!rows.length) rows.push(strip(14, <Text style={{ color: C.muted }}>No entries in this period.</Text>));

  const again = strip(
    14,
    <Text style={{ fontSize: 8, fontWeight: "bold", color: C.ink }}>
      {book.name} <Text style={{ fontWeight: "normal", color: C.muted }}>continued</Text>
    </Text>
  );
  const section: S = {
    title: bare ? strip(12, <Text style={eyebrowText}>All entries</Text>) : bookTitle(book, groupName, "book-" + book.id, COLUMN),
    again,
    rows,
    foot,
  };
  return { ...section, keep: sectionHeight(section) <= SHORT_BOOK };
}

type Combined = { id: string; title: string; kind: "account" | "ledger"; books: Book[]; names: Map<string, string> };
const combinedTitle = ({ id, title, books }: Combined) => ({ id, eyebrow: "Combined summary", title, right: `${books.length} books as one` });

/** What each book brought to a combined summary; the total line has the opening and closing balance of all. */
function combinedBooks(kind: "account" | "ledger", { rows, total }: Pick<ReturnType<typeof combinedSummary>, "rows" | "total">): R[] {
  const width = 84;
  const line = (row: { name: string; opening: number; dr: number; cr: number; closing: number }, bold: boolean) => {
    const weight = { fontWeight: bold ? ("bold" as const) : ("normal" as const) };
    return (
      <>
        <Text style={{ flex: 1, paddingRight: 6, maxLines: 1, textOverflow: "ellipsis", ...weight } as never}>{row.name}</Text>
        <Text style={{ width, textAlign: "right", ...weight }}>{row.opening ? sided(row.opening, kind) : "—"}</Text>
        <Text style={{ width, textAlign: "right", ...weight }}>{row.dr ? amount(row.dr) : "—"}</Text>
        <Text style={{ width, textAlign: "right", ...weight }}>{row.cr ? amount(row.cr) : "—"}</Text>
        <Text style={{ width, textAlign: "right", fontWeight: "bold", color: sideColor(row.closing) }}>{row.closing ? sided(row.closing, kind) : "—"}</Text>
      </>
    );
  };
  const head = strip(
    HEAD,
    <View style={headLine}>
      {["Book", "Opening", "Debit (Dr)", "Credit (Cr)", "Closing"].map((h, i) => (
        <Text key={h} style={{ ...headText, ...(i === 0 ? { flex: 1 } : { width, textAlign: "right" as const }) }}>{h}</Text>
      ))}
    </View>,
    { box: true }
  );
  return [
    ...rows.map((row, index) =>
      strip(rowHeight(1), <View style={{ ...rowLine, backgroundColor: index % 2 ? C.zebra : "#fff" }}>{line(row, false)}</View>, { head, box: true })
    ),
    strip(TOTAL, <View style={totalLine}>{line({ name: "Total", ...total }, true)}</View>, { head, box: true }),
  ];
}

/** In a strip lower than LINE + 3 the PDF library leaves the words out. */
const cancelOut = (transfers: number, words: string, head?: R): R[] =>
  transfers
    ? [strip(LINE + 5, <Text style={{ fontSize: 6.8, color: C.muted, marginTop: 3 }}>{`Entries between these books (₹ ${amount(transfers)}) cancel out${words}`}</Text>, { head })]
    : [];

/** Several books as one: the T-account first, then what each book brought to it. */
function combinedSection(part: Combined): S {
  const all = combinedSummary(part.books, part.kind, part.names);
  const { leftTotal, rightTotal } = all;
  const table = tTable({ drHeading: "Dr · net amounts", crHeading: "Cr · net amounts", left: withAmount(all.left), right: withAmount(all.right), leftTotal, rightTotal, strong: true });
  const note = cancelOut(all.transfers, " and are not in the table above. Debit and Credit below include them.", table[0].head);
  return { ...titles(combinedTitle(part)), keep: true, rows: [...table, ...note, strip(8, null), ...combinedBooks(part.kind, all)] };
}

/** The text if it fits on one line, else its beginning. */
function oneLine(text: string, size: number, width: number) {
  const line = text.replace(/\s+/g, " ").trim();
  if (textWidth(line, size) <= width) return line;
  let end = line.length;
  while (end > 0 && textWidth(line.slice(0, end), size) + size * 0.8 > width) end -= 1;
  return line.slice(0, end).trimEnd() + "…";
}

/** The entries stand this far in from their head's name, their amounts from its total. */
const INDENT = 6;
const INNER = 14;
const HEAD_SIZE = 8.6;
const HEAD_ROW = 16;
/** The strong line around and inside the cards. */
const EDGE = 1.1;

/**
 * The same with every entry under its head: each head a card with a strong
 * outline, in two columns, first the Dr side and then the Cr side. The books
 * come first, as they explain the opening and closing balance.
 */
function combinedWithEntries(part: Combined): Part[] {
  const all = combinedSummary(part.books, part.kind, part.names, true);
  const signed = (value: number) => (value < 0 ? "-" : "") + amount(value);
  const heads = [...withAmount(all.left), ...withAmount(all.right)];
  const entries = heads.flatMap((line) => line.entries ?? []);
  const amountWidth = entries.reduce((most, entry) => Math.max(most, textWidth(signed(entry.amount), FONT)), 36) + 6;
  const wordsWidth = COLUMN - 12 - DATE - amountWidth - INDENT - INNER;

  const headRow = (line: Line, goesOn = false): R => {
    const lines = lineCount(line.name, HEAD_SIZE, COLUMN - 12 - 60, line.name.length);
    return strip(
      HEAD_ROW + (lines - 1) * HEAD_SIZE * (LINE / FONT),
      <View style={{ height: "100%", flexDirection: "row", paddingHorizontal: 6, paddingTop: 2.4, backgroundColor: C.soft, fontSize: HEAD_SIZE, borderBottomWidth: line.entries?.length ? 0.8 : 0, borderBottomColor: C.outline }}>
        <Text style={{ flex: 1, fontWeight: "bold", color: C.ink }}>
          {line.name}
          {goesOn ? <Text style={{ fontWeight: "normal", color: C.muted }}> continued</Text> : null}
        </Text>
        <Text style={{ fontWeight: "bold", color: C.ink }}>{goesOn ? "" : amount(line.balance)}</Text>
      </View>,
      { box: true }
    );
  };
  const entryRow = (entry: HeadEntry): R => {
    const words = entryWords(entry);
    // The book it was made in stands out: that is what the reader looks for.
    const at = entry.side === "Cr" ? 5 : words.length - entry.book.length;
    const end = at + entry.book.length;
    const text = breakLines(words, FONT, wordsWidth, end, at);
    const cut = (from: number, to?: number) => text.slice(from, to).join("");
    const lines = cut(0).split("\n");
    const note = entry.narration.trim();
    const beside = note && textWidth(`${lines[lines.length - 1]} · ${note}`, FONT, true) < wordsWidth;
    return strip(
      rowHeight(lines.length + (note && !beside ? 1 : 0)),
      // The line is at its top, so none is left hanging under the last entry.
      <View style={{ height: "100%", flexDirection: "row", paddingTop: 2, paddingLeft: 6 + INDENT, paddingRight: 6 + INNER, borderTopWidth: 0.5, borderTopColor: C.line }}>
        <Text style={{ width: DATE, color: C.muted }}>{fireDateString(entry.date)}</Text>
        <View style={{ flex: 1 }}>
          <Text>
            {cut(0, at)}
            <Text style={{ fontWeight: "bold", color: C.ink }}>{cut(at, end)}</Text>
            {cut(end)}
            {beside ? <Text style={{ color: C.muted }}>{" · " + note}</Text> : null}
          </Text>
          {note && !beside ? <Text style={{ color: C.muted }}>{oneLine(note, FONT, wordsWidth - 2)}</Text> : null}
        </View>
        <Text style={{ width: amountWidth, textAlign: "right", color: entry.amount < 0 ? C.red : C.text }}>{signed(entry.amount)}</Text>
      </View>,
      { box: true }
    );
  };

  const side = (label: "Dr" | "Cr", lines: Line[], sum: number): CardSection<React.ReactNode> => {
    const caption = (text: string) => strip(18, <Text style={{ fontSize: 10, fontWeight: "bold", color: C.ink }}>{text}</Text>);
    return {
      title: caption(`${label} side`),
      onTop: caption(`${part.title} · ${label} side`),
      again: caption(`${part.title} · ${label} side (continued)`),
      cards: lines.map((line) => {
        const list = line.entries ?? [];
        return { title: headRow(line), again: headRow(line, true), rows: list.map(entryRow) };
      }),
      foot: strip(
        18,
        <View style={{ height: 18, flexDirection: "row", paddingHorizontal: 6 - EDGE, paddingTop: 3, borderWidth: EDGE, borderColor: C.outline, fontSize: HEAD_SIZE }}>
          <Text style={{ flex: 1, fontWeight: "bold", color: C.ink }}>{`Total ${label} side`}</Text>
          <Text style={{ fontWeight: "bold", color: C.ink }}>{amount(sum)}</Text>
        </View>
      ),
    };
  };

  const note = cancelOut(all.transfers, ": they are in Debit and Credit above, not under the heads below.");
  return [
    { sections: [{ ...titles(combinedTitle(part)), keep: all.rows.length < 12, rows: [...combinedBooks(part.kind, all), ...note] }] },
    ...[side("Dr", withAmount(all.left), all.leftTotal), side("Cr", withAmount(all.right), all.rightTotal)].filter((s) => s.cards.length).map((cards) => ({ cards })),
  ];
}

/** Money moved between accounts: totals for each pair, then every entry. */
function transferSections(transfers: AccountTransfer[], names: Map<string, string>): S[] {
  const nameOf = (id: string) => names.get(id) ?? "—";
  const total = transfers.reduce((sum, t) => sum + t.amount, 0);
  const col = { number: 22, date: 44, book: 190, amount: 72 };
  const cell = { paddingRight: 6 };
  const right = { width: col.amount, textAlign: "right" as const };
  const listHead = strip(
    HEAD,
    <View style={headLine}>
      <Text style={{ ...headText, width: col.number }}>#</Text>
      <Text style={{ ...headText, width: col.date }}>Date</Text>
      <Text style={{ ...headText, width: col.book }}>Particulars</Text>
      <Text style={{ ...headText, flex: 1 }}>Narration</Text>
      <Text style={{ ...headText, ...right }}>Dr ₹</Text>
      <Text style={{ ...headText, ...right }}>Cr ₹</Text>
    </View>
  );
  const heading = { id: "account-transfers", eyebrow: "Money moved between accounts", title: "Account to account", right: entryCount(transfers) };
  return [
    {
      ...titles(heading),
      rows: transfers.map((t, index) => {
        // A journal entry: the account that got the money (Dr), then "To" the one it left (Cr).
        const dr = lineCount(nameOf(t.to) + " Dr", FONT, col.book - 6, 99);
        const cr = lineCount("To " + nameOf(t.from), FONT, col.book - 18, 99);
        const note = lineCount(t.narration || " ", FONT, FULL - 10 - col.number - col.date - col.book - col.amount * 2 - 6);
        const side = { flexDirection: "row" as const };
        return strip(
          rowHeight(Math.max(dr + cr, note)),
          <View style={{ ...rowLine, backgroundColor: index % 2 ? C.zebra : "#fff" }}>
            <Text style={{ width: col.number, color: C.muted }}>{String(index + 1)}</Text>
            <Text style={{ width: col.date, color: C.muted }}>{fireDateString(t.date)}</Text>
            <View style={{ flex: 1 }}>
              <View style={{ ...side, height: dr * LINE }}>
                <Text style={{ ...cell, width: col.book, fontWeight: "bold" }}>{nameOf(t.to)} <Text style={{ fontWeight: "normal", color: C.muted }}>Dr</Text></Text>
                <Text style={{ flex: 1 }} />
                <Text style={{ ...right, fontWeight: "bold" }}>{amount(t.amount)}</Text>
                <Text style={right} />
              </View>
              <View style={{ ...side, height: cr * LINE }}>
                <Text style={{ ...cell, width: col.book, paddingLeft: 12, fontWeight: "bold" }}><Text style={{ fontWeight: "normal", color: C.muted }}>To </Text>{nameOf(t.from)}</Text>
                <Text style={{ flex: 1 }} />
                <Text style={right} />
                <Text style={{ ...right, fontWeight: "bold" }}>{amount(t.amount)}</Text>
              </View>
              <Text style={{ position: "absolute", top: 0, left: col.book, right: col.amount * 2 + 6, color: C.muted }}>{t.narration || " "}</Text>
            </View>
          </View>,
          { head: listHead }
        );
      }),
      foot: strip(
        TOTAL + LINE,
        <View style={{ ...totalLine, flexDirection: "column" }}>
          <View style={{ flexDirection: "row" }}>
            <Text style={{ flex: 1, fontWeight: "bold" }}>Total</Text>
            <Text style={{ ...right, fontWeight: "bold" }}>{amount(total)}</Text>
            <Text style={{ ...right, fontWeight: "bold" }}>{amount(total)}</Text>
          </View>
          <View style={{ flexDirection: "row" }}>
            <Text style={{ flex: 1, fontWeight: "bold" }}>Net balance (Dr less Cr)</Text>
            <Text style={{ ...right, fontWeight: "bold" }}>0.00</Text>
          </View>
        </View>
      ),
    },
  ];
}

function balanceList(id: string, title: string, books: Book[], groupName: (book: Book) => string): S[] {
  if (!books.length) return [];
  const head = strip(
    HEAD,
    <View style={headLine}>
      <Text style={{ ...headText, flex: 1 }}>Book</Text>
      <Text style={{ ...headText, width: 140 }}>Group</Text>
      <Text style={{ ...headText, width: 50, textAlign: "right" }}>Entries</Text>
      <Text style={{ ...headText, width: 90, textAlign: "right" }}>Closing balance</Text>
    </View>
  );
  return [
    {
      ...titles({ id, eyebrow: "Closing balances", title, right: `${books.length} books` }),
      rows: books.map((book, index) => {
        const lines = Math.max(lineCount(book.name, FONT, FULL - 300, 99), lineCount(groupName(book), FONT, 136));
        return strip(
          rowHeight(lines),
          <View style={{ ...rowLine, backgroundColor: index % 2 ? C.zebra : "#fff" }}>
            <View style={{ flex: 1 }}><Dest id={"book-" + book.id} style={{ fontWeight: "bold" }}>{book.name}</Dest></View>
            <Text style={{ width: 140, color: C.muted }}>{groupName(book)}</Text>
            <Text style={{ width: 50, textAlign: "right", color: C.muted }}>{String(book.transactionCount ?? book.transactions?.length ?? 0)}</Text>
            <Text style={{ width: 90, textAlign: "right", fontWeight: "bold", color: sideColor(book.balance) }}>{sided(book.balance, kindOfRecord(book.recordType))}</Text>
          </View>,
          { head }
        );
      }),
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Document                                                           */
/* ------------------------------------------------------------------ */

const Strips = ({ rows }: { rows: R[] }) => (
  <>
    {rows.map((row, index) => (
      <View key={index} style={{ height: row.h }}>{row.node}</View>
    ))}
  </>
);

/** Lays the parts on pages: full-width parts, then the books in two columns, then full width again. */
/** A book's table gets a strong outline, so side by side books stay apart. */
function BoxedStrips({ rows }: { rows: R[] }) {
  const runs: { box: boolean; rows: R[] }[] = [];
  rows.forEach((row) => {
    const last = runs[runs.length - 1];
    if (last && last.box === !!row.box) last.rows.push(row);
    else runs.push({ box: !!row.box, rows: [row] });
  });
  return (
    <>
      {runs.map((run, index) => (
        <View key={index}>
          <Strips rows={run.rows} />
          {/* Drawn over the table, so it takes no room of its own. */}
          {run.box ? <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderWidth: EDGE, borderColor: C.outline }} /> : null}
        </View>
      ))}
    </>
  );
}

/** Two columns of cards, each with its outline. */
const cardsBeside = (left: R[], right: R[]) => (
  <View style={{ flexDirection: "row", gap: GUTTER }}>
    <View style={{ width: COLUMN }}><BoxedStrips rows={left} /></View>
    <View style={{ width: COLUMN }}><BoxedStrips rows={right} /></View>
  </View>
);

/** One card over the whole width, its entries in two columns with a line between. */
const cardOver = (title: R, left: R[], right: R[]) => (
  <View style={{ height: "100%" }}>
    <Strips rows={[title]} />
    {right.length ? (
      <View style={{ flexDirection: "row" }}>
        <View style={{ width: FULL / 2 }}><Strips rows={left} /></View>
        <View style={{ width: FULL / 2 }}><Strips rows={right} /></View>
      </View>
    ) : (
      <Strips rows={left} />
    )}
    {right.length ? <View style={{ position: "absolute", top: title.h, bottom: 0, left: FULL / 2 - EDGE / 2, width: EDGE, backgroundColor: C.outline }} /> : null}
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderWidth: EDGE, borderColor: C.outline }} />
  </View>
);

type Part = { sections?: S[]; cards?: CardSection<React.ReactNode>; columns?: boolean; newPage?: boolean };

function layPages(parts: Part[]): React.ReactNode[][] {
  const pages: React.ReactNode[][] = [];
  let used = PAGE_HEIGHT;
  const room = () => PAGE_HEIGHT - used - (used ? GAP : 0);
  const place = (index: number, node: React.ReactNode, height: number) => {
    if (index > 0 || !pages.length || used >= PAGE_HEIGHT) {
      pages.push([]);
      used = 0;
    }
    const page = pages[pages.length - 1];
    if (used) {
      page.push(<View key={"gap" + page.length} style={{ height: GAP }} />);
      used += GAP;
    }
    page.push(<React.Fragment key={page.length}>{node}</React.Fragment>);
    used += height;
  };
  const startIfLow = () => {
    // Too little left for a heading and some lines.
    if (room() < 110) used = PAGE_HEIGHT;
    return used >= PAGE_HEIGHT ? PAGE_HEIGHT : room();
  };
  const lay = (regions: Region<React.ReactNode>[]) =>
    regions.forEach((region, index) => {
      if (region.rows.length) place(index, <BoxedStrips rows={region.rows} />, region.used);
      else if (index === 0) used = PAGE_HEIGHT;
    });
  const full = (sections: S[], first: number) => lay(fillRegions(sections, (region) => (region ? PAGE_HEIGHT : first), { fillGaps: true }));

  const newspaper = (sections: S[], first: number) =>
    fillColumns(sections, first, PAGE_HEIGHT).forEach(({ left, right, height }, index) => {
      if (!left.rows.length && !right.rows.length) {
        used = PAGE_HEIGHT;
        return;
      }
      place(
        index,
        <View style={{ flexDirection: "row", gap: GUTTER, height }}>
          <View style={{ width: COLUMN }}><BoxedStrips rows={left.rows} /></View>
          <View style={{ width: COLUMN }}><BoxedStrips rows={right.rows} /></View>
        </View>,
        height
      );
    });
  parts.forEach(({ sections = [], cards, columns, newPage }) => {
    if (!sections.length && !cards) return;
    if (newPage) used = PAGE_HEIGHT;
    const first = startIfLow();
    if (cards) lay(fillCards(cards, first, PAGE_HEIGHT, { beside: cardsBeside, wide: cardOver }));
    else (columns ? newspaper : full)(sections, first);
  });
  return pages;
}

const generatedStamp = () =>
  new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

export function ReportDocument({ fy, config }: { fy: FullFY; config: ReportConfig }) {
  const generated = generatedStamp();
  const names = new Map<string, string>();
  [...fy.accounts, ...fy.ledgers].forEach((b) => names.set(b.id, b.name));
  const groups = new Map(fy.groups.map((g) => [g.id, g]));
  const groupName = (book: Book) => groups.get(book.group)?.name || "Ungrouped";
  const getBook = (id: string) => [...fy.accounts, ...fy.ledgers].find((b) => b.id === id) as Book | undefined;

  const chosen = new Set(config.bookIds);
  const ledgers = alphabetical(fy.ledgers.filter((b) => chosen.has(b.id))).sort((a, b) => byName({ name: groupName(a as Book) }, { name: groupName(b as Book) })) as Book[];
  const accounts = alphabetical(fy.accounts.filter((b) => chosen.has(b.id))).sort((a, b) => byName({ name: groupName(a as Book) }, { name: groupName(b as Book) })) as Book[];
  const groupBooks = (g: FullFY["groups"][number]) =>
    (g.watch ?? []).map((w) => (w.recordType === "group" ? groups.get(w.id) : getBook(w.id))).filter(Boolean) as WatchBookOrGroup[];
  // A group whose books are all nil has nothing to show.
  const summaries = config.summaries
    ? alphabetical(fy.groups.filter((g) => g.summarize && flatten(groupBooks(g)).some((b) => Math.abs(b.balance || 0) > 0.004)))
    : [];
  const singleBook = !config.statements && !config.summaries && ledgers.length + accounts.length === 1;
  if (!singleBook && (config.entries || config.bookSummary)) {
    // A book with no entry and no balance only fills paper.
    const hasSomething = (b: Book) => (b.transactions?.length ?? 0) > 0 || Math.abs(b.balance || 0) > 0.004;
    ledgers.splice(0, ledgers.length, ...ledgers.filter(hasSomething));
    accounts.splice(0, accounts.length, ...accounts.filter(hasSomething));
  }

  const transfers = config.transfers ? transfersOf(fy.accounts.filter((b) => chosen.has(b.id)) as Book[]) : [];
  const combined = config.bookSummary?.combined ? combinedParts(accounts, ledgers) : [];
  const books = [...accounts, ...ledgers];
  // One book: its summary sits on top of its own entries, under one heading.
  const onTop = singleBook && config.entries;
  const separate = config.bookSummary?.separate && !onTop ? books : [];
  const balancesOnly = !config.entries && !config.bookSummary;

  const contents = [
    {
      title: "Statements",
      entries: config.statements
        ? [
            { id: "balance-sheet", label: "Balance Sheet" },
            { id: "capital-account", label: "Capital A/c" },
          ]
        : [],
    },
    { title: "Group summaries", entries: [...summaries.filter((g) => g.type === "Account"), ...summaries.filter((g) => g.type !== "Account")].map((g) => ({ id: "group-" + g.id, label: g.name, note: g.type === "Account" ? "Balance Sheet" : "Capital A/c" })) },
    { title: "Combined summary", entries: combined.map((part) => ({ id: part.id, label: part.title, note: `${part.books.length} books` })) },
    // With entries as well, one line covers the summaries: each book is listed once, at its entries.
    {
      title: "Separate summaries",
      entries: !separate.length
        ? []
        : config.entries
          ? [{ id: "summary-" + separate[0].id, label: "Summary of each book", note: `${separate.length} books` }]
          : separate.map((b) => ({ id: "summary-" + b.id, label: b.name, note: groupName(b) })),
    },
    { title: "Accounts", entries: config.entries || balancesOnly ? accounts.map((b) => ({ id: "book-" + b.id, label: b.name, note: groupName(b) })) : [] },
    { title: "Between accounts", entries: transfers.length ? [{ id: "account-transfers", label: "Account to account", note: entryCount(transfers) }] : [] },
    { title: "Ledgers", entries: config.entries || balancesOnly ? ledgers.map((b) => ({ id: "book-" + b.id, label: b.name, note: groupName(b) })) : [] },
  ];

  const statements = config.statements
    ? [
        tStatement({
          id: "balance-sheet",
          eyebrow: "Statement",
          title: "Balance Sheet",
          watch: statementWatch(fy.groups, BALANCE_SHEET_GROUP_ID) as WatchBookOrGroup[],
          extra: [{ name: "Capital A/c", balance: -fy.capitalCarryFoward, bold: true }],
          drHeading: "Liabilities",
          crHeading: "Assets",
          crForwardLabel: "Surplus",
          drForwardLabel: "Short",
        }),
        tStatement({
          id: "capital-account",
          eyebrow: "Statement",
          title: "Capital A/c",
          watch: statementWatch(fy.groups, CAPITAL_ACCOUNT_GROUP_ID) as WatchBookOrGroup[],
          extra: [{ name: "Opening capital", balance: fy.capitalBackForward, bold: true }],
          drHeading: "Dr · Drawings & losses",
          crHeading: "Cr · Capital & income",
          crForwardLabel: "Trf. to Balance Sheet",
          drForwardLabel: "Trf. to Balance Sheet (deficit)",
        }),
      ]
    : [];
  const groupSummaries = (type: "Account" | "Ledger") => summaries.filter((g) => g.type === type).map((g) =>
    tStatement({
      id: "group-" + g.id,
      eyebrow: g.type === "Account" ? "Balance Sheet group" : "Capital A/c group",
      title: g.name,
      watch: groupBooks(g),
      drHeading: g.type === "Account" ? "Liabilities · Cr" : "Dr",
      crHeading: g.type === "Account" ? "Assets · Dr" : "Cr",
      net: g.type === "Account" ? "account" : "ledger",
      crForwardLabel: "",
      drForwardLabel: "",
    })
  );

  const lines = contents.reduce((sum, section) => sum + section.entries.length, 0);
  const index = config.index !== false && lines > 3;
  // Nothing on page one but the name at its top: the entries go right under it.
  const bare = !index && !statements.length && !summaries.length && !combined.length && !separate.length;
  // Else entries begin on a page of their own; one book's stay under its summary.
  const entriesOf = (some: Book[], first: boolean): Part => ({
    sections: config.entries ? some.filter((book) => !onTop || book.transactions.length).map((book) => bookEntriesSection(book, names, groupName(book), onTop)) : [],
    columns: true,
    newPage: !singleBook && !(bare && first),
  });
  const summaryOf = (book: Book) => bookSummarySection(book, names, groupName(book), "summary-" + book.id);
  const pages = layPages([
    { sections: [cover(fy, config), ...(index ? [contentsSection(contents)] : [])] },
    // The index has its page to itself. Each statement is a part of its own, so
    // its groups come after it and never fill a gap before it.
    { sections: [...statements.slice(0, 1), ...groupSummaries("Account")], newPage: index },
    { sections: [...statements.slice(1), ...groupSummaries("Ledger")], newPage: index && !statements.length && !summaries.some((g) => g.type === "Account") },
    ...(config.bookSummary?.nested
      ? combined.flatMap((part) => combinedWithEntries({ ...part, names }))
      : [{ sections: combined.map((part) => combinedSection({ ...part, names })) }]
    ).map((part, at) => (at ? part : { ...part, newPage: index && !statements.length && !summaries.length })),
    // Accounts first, then ledgers: one never fills a gap among the other.
    { newPage: index && !statements.length && !summaries.length && !combined.length, sections: separate.filter((book) => kindOfRecord(book.recordType) === "account").map(summaryOf) },
    { newPage: index && !statements.length && !summaries.length && !combined.length && !accounts.length, sections: separate.filter((book) => kindOfRecord(book.recordType) === "ledger").map(summaryOf) },
    { newPage: index && balancesOnly && !statements.length && !summaries.length, sections: [
      ...(onTop ? books.map((book) => bookSummarySection(book, names, groupName(book), "book-" + book.id)) : []),
      ...(balancesOnly
        ? [...balanceList("list-accounts", "Accounts", accounts, groupName), ...balanceList("list-ledgers", "Ledgers", ledgers, groupName)]
        : []),
    ] },
    entriesOf(accounts, true),
    { sections: transfers.length ? transferSections(transfers, names) : [] },
    entriesOf(ledgers, !accounts.length && !transfers.length),
  ]);
  return (
    <Document title={`${fy.company.name} · FY ${fy.name} · ${config.title}`} author="RNG Books">
      {pages.map((page, index) => (
        <Page
          key={index}
          size="A4"
          // The strips already fill each page; react-pdf must not cut it again.
          wrap={false}
          style={{ paddingTop: PAGE.top, paddingBottom: PAGE.bottom, paddingHorizontal: PAGE.side, fontSize: FONT, fontFamily: "Roboto", color: C.text, lineHeight: LINE / FONT }}
        >
          <View style={{ position: "absolute", top: 11, left: PAGE.side, right: PAGE.side, flexDirection: "row", fontSize: 6.5, color: C.faint }}>
            <Text style={{ flexGrow: 1 }}>{`${fy.company.name}  ·  FY ${fy.name}  ·  ${config.title}`}</Text>
            {/* On every page, so a loose sheet still says which days it covers. */}
            <Text style={{ fontWeight: "bold", color: C.muted }}>{`${fireDateString(fy.fyStart)} to ${fireDateString(fy.fyEnd)}`}</Text>
          </View>
          {/* Without this height a page that is not full comes out shorter than A4. */}
          <View style={{ height: PAGE.height - PAGE.top - PAGE.bottom }}>{page}</View>
          <View style={{ position: "absolute", top: 814, left: PAGE.side, right: PAGE.side, flexDirection: "row", fontSize: 6.5, fontWeight: "bold", color: C.text, borderTopWidth: 0.5, borderTopColor: C.line, paddingTop: 4 }}>
            <Text style={{ flexGrow: 1 }}>Generated {generated} · Dr / Cr shown the Indian way · amounts in ₹</Text>
            <Text>{`Page ${index + 1} of ${pages.length}`}</Text>
          </View>
        </Page>
      ))}
    </Document>
  );
}

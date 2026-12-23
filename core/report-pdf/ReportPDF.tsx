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
import { drCr, kindOfRecord } from "../utils/drcr";
import { ifscLabel } from "../utils/ifsc";
import { alphabetical, byName, groupsThenBooks } from "../utils/sortOrder";
import { Book, BookEntry } from "../voucher/_schema";
import type { WatchBookOrGroup } from "./statementLines";
import { notePdfIndexPage, pdfIndexPageLabel } from "./pdfIndex";
import { Line, flatten, statementSides } from "./statementLines";
import { bookSummarySides } from "./bookSummary";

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
  green: "#15803D",
  red: "#B42318",
};

const amount = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    signDisplay: "never",
  }).format(value);

const sided = (value: number, kind: "account" | "ledger") => `${amount(value)} ${drCr(value, kind)}`;
const sideColor = (value: number) => (value >= 0 ? C.green : C.red);

function Dest({ id, children, style }: { id: string; children: string; style: Record<string, unknown> }) {
  return (
    <View style={{ flexGrow: (style as { flexGrow?: number }).flexGrow ?? 0, flexShrink: 1 }}>
      <View render={({ pageNumber }) => { notePdfIndexPage(id, pageNumber); return null; }} />
      <Text id={id} style={{ ...style, flexGrow: 0 } as never}>{children}</Text>
    </View>
  );
}

function SectionTitle({ id, eyebrow, title, right }: { id: string; eyebrow: string; title: string; right?: string }) {
  return (
    <View style={{ marginTop: 6, marginBottom: 8 }} wrap={false} minPresenceAhead={80}>
      <Text style={{ fontSize: 6.5, color: C.muted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 2 }}>{eyebrow}</Text>
      <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
        <Dest id={id} style={{ fontSize: 14, fontWeight: "bold", color: C.ink, flexGrow: 1 }}>
          {title}
        </Dest>
        {right ? <Text style={{ fontSize: 8, color: C.muted }}>{right}</Text> : null}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Cover and contents                                                 */
/* ------------------------------------------------------------------ */

function Cover({ fy, config }: { fy: FullFY; config: ReportConfig }) {
  const assets = fy.accounts.filter((b) => b.balance > 0).reduce((s, b) => s + b.balance, 0);
  const liabilities = fy.accounts.filter((b) => b.balance < 0).reduce((s, b) => s + b.balance, 0);
  const figures = [
    { label: "Total assets", value: sided(assets, "account"), color: C.green },
    { label: "Outside liabilities", value: sided(liabilities, "account"), color: C.red },
    { label: "Opening capital", value: sided(fy.capitalBackForward, "ledger"), color: sideColor(fy.capitalBackForward) },
    { label: "Closing capital", value: sided(fy.capitalCarryFoward, "ledger"), color: sideColor(fy.capitalCarryFoward) },
  ];
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ backgroundColor: C.soft, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 20, color: C.ink }}>
        <Text style={{ fontSize: 7, letterSpacing: 1.4, color: C.muted, textTransform: "uppercase" }}>{config.title}</Text>
        <Text style={{ fontSize: 22, fontWeight: "bold", marginTop: 6, lineHeight: 1.2 }}>{fy.company.name}</Text>
        <Text style={{ fontSize: 9, color: C.muted, marginTop: 6 }}>
          Financial year {fy.name}
          {fy.fyStart && fy.fyEnd ? `  ·  ${fireDateString(fy.fyStart)} to ${fireDateString(fy.fyEnd)}` : ""}
          {fy.company.panCard ? `  ·  PAN ${fy.company.panCard}` : ""}
        </Text>
        <Text style={{ fontSize: 7, color: C.muted, marginTop: 10 }}>
          Generated on {generatedStamp()} with RNG Books
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 6, marginTop: 8 }}>
        {figures.map((f) => (
          <View key={f.label} style={{ flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 4, padding: 8 }}>
            <Text style={{ fontSize: 6.5, color: C.muted, textTransform: "uppercase", letterSpacing: 0.6 }}>{f.label}</Text>
            <Text style={{ fontSize: 10, fontWeight: "bold", color: f.color, marginTop: 3 }}>{f.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

type IndexEntry = { id: string; label: string; note?: string };

function Contents({ sections }: { sections: { title: string; entries: IndexEntry[] }[] }) {
  const visible = sections.filter((s) => s.entries.length);
  if (!visible.length) return null;
  return (
    <View style={{ marginBottom: 8 }}>
      <Text style={{ fontSize: 11, fontWeight: "bold", color: C.ink, marginBottom: 2 }}>Contents</Text>
      <View style={{ flexDirection: "row", marginBottom: 6 }}>
        <Text style={{ fontSize: 7, color: C.muted, flexGrow: 1 }}>Click any line to jump to it.</Text>
        <Text style={{ fontSize: 6.5, color: C.muted, letterSpacing: 0.8, textTransform: "uppercase" }}>Page</Text>
      </View>
      {visible.map((section) => (
        <View key={section.title} style={{ marginBottom: 6 }}>
          <Text style={{ fontSize: 6.5, color: C.muted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 2 }}>{section.title}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14 }}>
          {section.entries.map((entry) => (
            <Link key={entry.id} src={"#" + entry.id} style={{ textDecoration: "none", color: C.text, width: "48%" }}>
              <View style={{ flexDirection: "row", alignItems: "flex-end", paddingVertical: 2 }} wrap={false}>
                <Text style={{ maxWidth: "75%" }}>
                  {entry.label}
                  {entry.note ? <Text style={{ color: C.muted }}>{"   " + entry.note}</Text> : null}
                </Text>
                <View style={{ flexGrow: 1, borderBottomWidth: 0.6, borderBottomStyle: "dotted", borderBottomColor: C.faint, marginHorizontal: 4, marginBottom: 2 }} />
                {/* Filled from the first render pass (the worker renders twice). */}
                <Text style={{ width: 18, textAlign: "right", fontWeight: "bold" }}>{pdfIndexPageLabel(entry.id)}</Text>
              </View>
            </Link>
          ))}
          </View>
        </View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* T-statements (Balance Sheet, Capital A/c, group summaries)         */
/* ------------------------------------------------------------------ */


const cellRow = { flexDirection: "row" as const, paddingVertical: 3, paddingHorizontal: 6 };
const headText = { fontSize: 6.5, letterSpacing: 0.8, textTransform: "uppercase" as const, color: C.muted, fontWeight: "bold" as const };

/** One cell of a T-table row. An empty line still takes the same height as its neighbour. */
function TCell({ line }: { line?: Line }) {
  return (
    <View style={{ ...cellRow, flex: 1 }}>
      <Text style={{ flexGrow: 1, flexShrink: 1, paddingRight: 6, fontWeight: line?.bold ? "bold" : "normal", color: line?.bold ? C.ink : C.text }}>{line ? line.name : " "}</Text>
      <Text style={{ fontWeight: line?.bold ? "bold" : "normal" }}>{line ? amount(line.balance) : ""}</Text>
    </View>
  );
}

const Divider = () => <View style={{ width: 1, backgroundColor: C.line }} />;

/**
 * Both sides are drawn row by row (left cell + right cell in one row), so the
 * lines and the Total rows always line up, whatever the names wrap to.
 */
function TTable({ drHeading, crHeading, left, right, leftTotal, rightTotal }: { drHeading: string; crHeading: string; left: Line[]; right: Line[]; leftTotal: number; rightTotal: number }) {
  const rows = Math.max(left.length, right.length);
  const total = (value: number) => (
    <View style={{ ...cellRow, flex: 1, paddingVertical: 4 }}>
      <Text style={{ flexGrow: 1, fontWeight: "bold" }}>Total</Text>
      <Text style={{ fontWeight: "bold" }}>{amount(value)}</Text>
    </View>
  );
  return (
    <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 4 }}>
      <View style={{ flexDirection: "row", backgroundColor: C.soft }} wrap={false}>
        <View style={{ ...cellRow, flex: 1, paddingVertical: 4 }}><Text style={{ ...headText, flexGrow: 1 }}>{drHeading}</Text><Text style={headText}>Amount ₹</Text></View>
        <Divider />
        <View style={{ ...cellRow, flex: 1, paddingVertical: 4 }}><Text style={{ ...headText, flexGrow: 1 }}>{crHeading}</Text><Text style={headText}>Amount ₹</Text></View>
      </View>
      {Array.from({ length: rows }).map((_, index) => (
        <View key={index} style={{ flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: C.line }} wrap={false}>
          <TCell line={left[index]} />
          <Divider />
          <TCell line={right[index]} />
        </View>
      ))}
      <View style={{ flexDirection: "row", borderTopWidth: 0.8, borderTopColor: C.faint, borderBottomWidth: 1.6, borderBottomColor: C.faint }} wrap={false}>
        {total(leftTotal)}
        <Divider />
        {total(rightTotal)}
      </View>
    </View>
  );
}

function TStatement({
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
}) {
  const { left, right, difference, leftTotal, rightTotal, total, rows } = statementSides(watch, {
    extra,
    crForwardLabel,
    drForwardLabel,
    net: !!net,
  });

  return (
    <View style={{ marginBottom: 14 }}>
      <SectionTitle id={id} eyebrow={eyebrow} title={title} />
      <TTable drHeading={drHeading} crHeading={crHeading} left={left} right={right} leftTotal={net ? leftTotal : total} rightTotal={net ? rightTotal : total} />
      {net ? (
        <View style={{ flexDirection: "row", marginTop: 4, paddingVertical: 5, paddingHorizontal: 6, backgroundColor: C.soft, borderRadius: 3 }} wrap={false}>
          <Text style={{ flexGrow: 1, fontSize: 6.5, letterSpacing: 0.8, textTransform: "uppercase", color: C.muted, fontWeight: "bold" }}>Net balance</Text>
          <Text style={{ fontWeight: "bold", color: sideColor(difference) }}>{sided(difference, net)}</Text>
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Book statements                                                    */
/* ------------------------------------------------------------------ */

const COLS = { date: 50, dr: 66, cr: 66, bal: 78 };

function BookHeaderRow() {
  const h = { fontSize: 6.5, letterSpacing: 0.6, textTransform: "uppercase" as const, color: C.muted, fontWeight: "bold" as const };
  return (
    <View style={{ flexDirection: "row", backgroundColor: C.soft, paddingVertical: 4, paddingHorizontal: 6 }} fixed>
      <Text style={{ ...h, width: COLS.date }}>Date</Text>
      <Text style={{ ...h, flexGrow: 1, flexShrink: 1 }}>Particulars</Text>
      <Text style={{ ...h, width: COLS.dr, textAlign: "right" }}>Debit (Dr)</Text>
      <Text style={{ ...h, width: COLS.cr, textAlign: "right" }}>Credit (Cr)</Text>
      <Text style={{ ...h, width: COLS.bal, textAlign: "right" }}>Balance</Text>
    </View>
  );
}

function BookStatement({ book, names, groupName, summary }: { book: Book; names: Map<string, string>; groupName: string; summary?: boolean }) {
  const kind = kindOfRecord(book.recordType);
  const entries = book.transactions as BookEntry[];
  let dr = 0;
  let cr = 0;
  entries.forEach((t) => {
    const side = drCr(t.type === "CR" ? 1 : -1, kind);
    if (side === "Dr") dr += t.amount;
    else cr += t.amount;
  });
  const first = entries[0];
  // The opening balance entry is the Opening; the summary's debits and credits leave it out.
  const lead = entries.findIndex((t) => t.transacionCategory !== "open");
  const openRows = lead < 0 ? entries : entries.slice(0, lead);
  const opening = openRows.length
    ? openRows[openRows.length - 1].nextBalance
    : first
      ? first.nextBalance - (first.type === "CR" ? first.amount : -first.amount)
      : book.balance;
  let sumDr = dr;
  let sumCr = cr;
  openRows.forEach((t) => {
    if (drCr(t.type === "CR" ? 1 : -1, kind) === "Dr") sumDr -= t.amount;
    else sumCr -= t.amount;
  });

  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", borderBottomWidth: 1, borderBottomColor: C.faint, paddingBottom: 4, marginBottom: 4 }} wrap={false} minPresenceAhead={60}>
        <View style={{ flexGrow: 1, flexShrink: 1 }}>
          <Text style={{ fontSize: 6.5, color: C.muted, letterSpacing: 1, textTransform: "uppercase" }}>
            {kind === "account" ? "Account" : "Ledger"} · {groupName}
          </Text>
          <Dest id={"book-" + book.id} style={{ fontSize: 12, fontWeight: "bold", color: C.ink, marginTop: 1 }}>
            {book.name}
          </Dest>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ fontSize: 6.5, color: C.muted, textTransform: "uppercase", letterSpacing: 0.6 }}>Closing balance</Text>
          <Text style={{ fontSize: 11, fontWeight: "bold", color: sideColor(book.balance) }}>₹ {sided(book.balance, kind)}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 12, marginBottom: 5, color: C.muted, fontSize: 7 }} wrap={false}>
        <Text>Opening {sided(opening, kind)}</Text>
        <Text>Debits {amount(sumDr)}</Text>
        <Text>Credits {amount(sumCr)}</Text>
        <Text>{entries.length - openRows.length} entries</Text>
        {"accountNumber" in book && book.accountNumber ? <Text>A/c no. {String(book.accountNumber)}</Text> : null}
        {"ifscCode" in book && book.ifscCode ? <Text>IFSC {ifscLabel(String(book.ifscCode))}</Text> : null}
      </View>
      {summary && entries.length > 0 ? (
        <View style={{ marginBottom: 10 }}>
          <Text style={{ fontSize: 6.5, color: C.muted, letterSpacing: 1, textTransform: "uppercase", marginBottom: 3 }}>Summary by book</Text>
          {(() => {
            const sides = bookSummarySides(book, names);
            return <TTable drHeading="Dr" crHeading="Cr" left={sides.left} right={sides.right} leftTotal={sides.leftTotal} rightTotal={sides.rightTotal} />;
          })()}
          <Text style={{ fontSize: 6.5, color: C.muted, letterSpacing: 1, textTransform: "uppercase", marginTop: 10 }}>All entries</Text>
        </View>
      ) : null}
      {entries.length === 0 ? (
        <Text style={{ color: C.muted, paddingVertical: 6 }}>No entries in this year.</Text>
      ) : (
        <View>
          <BookHeaderRow />
          {entries.map((t, index) => {
            const side = drCr(t.type === "CR" ? 1 : -1, kind);
            const otherId = t.primaryBook === book.id ? (t as { secondaryBook?: string }).secondaryBook : t.primaryBook;
            const other = (otherId && names.get(otherId)) || (t.primaryBookType === "capital" ? "Capital A/c" : "");
            return (
              <View key={t.id + index} style={{ flexDirection: "row", paddingVertical: 3, paddingHorizontal: 6, backgroundColor: index % 2 ? C.zebra : "#fff", borderBottomWidth: 0.5, borderBottomColor: C.line }} wrap={false}>
                <Text style={{ width: COLS.date, color: C.muted }}>{fireDateString(t.date)}</Text>
                <View style={{ flexGrow: 1, flexShrink: 1, paddingRight: 6 }}>
                  <Text>
                    <Text style={{ color: C.muted }}>{side === "Dr" ? "To " : "By "}</Text>
                    <Text style={{ fontWeight: "bold" }}>{other || "—"}</Text>
                  </Text>
                  {t.particular ? <Text style={{ color: C.muted, fontSize: 7, marginTop: 1 }}>{t.particular}</Text> : null}
                </View>
                <Text style={{ width: COLS.dr, textAlign: "right" }}>{side === "Dr" ? amount(t.amount) : ""}</Text>
                <Text style={{ width: COLS.cr, textAlign: "right" }}>{side === "Cr" ? amount(t.amount) : ""}</Text>
                <Text style={{ width: COLS.bal, textAlign: "right", fontWeight: "bold", color: sideColor(t.nextBalance) }}>{sided(t.nextBalance, kind)}</Text>
              </View>
            );
          })}
          <View style={{ flexDirection: "row", paddingVertical: 4, paddingHorizontal: 6, borderTopWidth: 0.8, borderTopColor: C.faint }} wrap={false}>
            <Text style={{ width: COLS.date }} />
            <Text style={{ flexGrow: 1, fontWeight: "bold" }}>Total</Text>
            <Text style={{ width: COLS.dr, textAlign: "right", fontWeight: "bold" }}>{amount(dr)}</Text>
            <Text style={{ width: COLS.cr, textAlign: "right", fontWeight: "bold" }}>{amount(cr)}</Text>
            <Text style={{ width: COLS.bal, textAlign: "right", fontWeight: "bold", color: sideColor(book.balance) }}>{sided(book.balance, kind)}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

function BalanceList({ id, title, books, groupName }: { id: string; title: string; books: Book[]; groupName: (book: Book) => string }) {
  if (!books.length) return null;
  return (
    <View style={{ marginBottom: 14 }}>
      <SectionTitle id={id} eyebrow="Closing balances" title={title} right={`${books.length} books`} />
      <View style={{ flexDirection: "row", backgroundColor: C.soft, paddingVertical: 4, paddingHorizontal: 6 }}>
        {["Book", "Group", "Entries", "Closing balance"].map((h, i) => (
          <Text key={h} style={{ fontSize: 6.5, letterSpacing: 0.6, textTransform: "uppercase", color: C.muted, fontWeight: "bold", ...(i === 0 ? { flexGrow: 1 } : { width: i === 3 ? 90 : i === 1 ? 140 : 50, textAlign: i === 1 ? "left" : "right" }) }}>
            {h}
          </Text>
        ))}
      </View>
      {books.map((book, index) => {
        const kind = kindOfRecord(book.recordType);
        return (
          <View key={book.id} style={{ flexDirection: "row", paddingVertical: 3, paddingHorizontal: 6, backgroundColor: index % 2 ? C.zebra : "#fff", borderBottomWidth: 0.5, borderBottomColor: C.line }} wrap={false}>
            <Dest id={"book-" + book.id} style={{ flexGrow: 1, flexShrink: 1, fontWeight: "bold" }}>{book.name}</Dest>
            <Text style={{ width: 140, color: C.muted }}>{groupName(book)}</Text>
            <Text style={{ width: 50, textAlign: "right", color: C.muted }}>{String(book.transactionCount ?? book.transactions?.length ?? 0)}</Text>
            <Text style={{ width: 90, textAlign: "right", fontWeight: "bold", color: sideColor(book.balance) }}>{sided(book.balance, kind)}</Text>
          </View>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Document                                                           */
/* ------------------------------------------------------------------ */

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
  const summaries = config.summaries ? alphabetical(fy.groups.filter((g) => g.summarize)) : [];
  const singleBook = !config.statements && !config.summaries && ledgers.length + accounts.length === 1;
  if (!singleBook && config.entries) {
    // A book with no entry and no balance only fills paper.
    const hasSomething = (b: Book) => (b.transactions?.length ?? 0) > 0 || Math.abs(b.balance || 0) > 0.004;
    ledgers.splice(0, ledgers.length, ...ledgers.filter(hasSomething));
    accounts.splice(0, accounts.length, ...accounts.filter(hasSomething));
  }

  const contents = [
    {
      title: "Statements",
      entries: config.statements
        ? [
            { id: "capital-account", label: "Capital A/c" },
            { id: "balance-sheet", label: "Balance Sheet" },
          ]
        : [],
    },
    { title: "Group summaries", entries: summaries.map((g) => ({ id: "group-" + g.id, label: g.name, note: g.type === "Account" ? "Balance Sheet" : "Capital A/c" })) },
    { title: "Ledgers", entries: ledgers.map((b) => ({ id: "book-" + b.id, label: b.name, note: groupName(b) })) },
    { title: "Accounts", entries: accounts.map((b) => ({ id: "book-" + b.id, label: b.name, note: groupName(b) })) },
  ];

  // Each part starts on its own page; pages are never forced in between, so
  // no page is left blank or half empty on purpose.
  const frame = (key: string, children: React.ReactNode, bookmark?: string) => (
    <Page
      key={key}
      wrap
      size="A4"
      style={{ paddingTop: 30, paddingBottom: 34, paddingHorizontal: 32, fontSize: 7.8, fontFamily: "Roboto", color: C.text, lineHeight: 1.3 }}
      bookmark={bookmark}
    >
      {/* running header and footer */}
      <View fixed style={{ position: "absolute", top: 12, left: 32, right: 32, flexDirection: "row", fontSize: 6.5, color: C.faint }}>
        <Text style={{ flexGrow: 1 }} render={({ pageNumber }) => (pageNumber > 1 ? `${fy.company.name}  ·  FY ${fy.name}  ·  ${config.title}` : "")} />
      </View>
      <View fixed style={{ position: "absolute", top: 812, left: 32, right: 32, flexDirection: "row", fontSize: 6.5, color: C.faint, borderTopWidth: 0.5, borderTopColor: C.line, paddingTop: 5 }}>
        <Text style={{ flexGrow: 1 }}>Generated {generated} · Dr / Cr shown the Indian way · amounts in ₹</Text>
        <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
      </View>
      {children}
    </Page>
  );

  const statements = config.statements ? (
    <>
      <TStatement
        id="capital-account"
        eyebrow="Statement"
        title="Capital A/c"
        watch={statementWatch(fy.groups, CAPITAL_ACCOUNT_GROUP_ID) as WatchBookOrGroup[]}
        extra={[{ name: "Opening capital", balance: fy.capitalBackForward, bold: true }]}
        drHeading="Dr · Drawings & losses"
        crHeading="Cr · Capital & income"
        crForwardLabel="Trf. to Balance Sheet"
        drForwardLabel="Trf. to Balance Sheet (deficit)"
      />
      <TStatement
        id="balance-sheet"
        eyebrow="Statement"
        title="Balance Sheet"
        watch={statementWatch(fy.groups, BALANCE_SHEET_GROUP_ID) as WatchBookOrGroup[]}
        extra={[{ name: "Capital A/c", balance: -fy.capitalCarryFoward, bold: true }]}
        drHeading="Liabilities"
        crHeading="Assets"
        crForwardLabel="Surplus"
        drForwardLabel="Short"
      />
    </>
  ) : null;

  const groupSummaries = summaries.map((g) => (
    <TStatement
      key={g.id}
      id={"group-" + g.id}
      eyebrow={g.type === "Account" ? "Balance Sheet group" : "Capital A/c group"}
      title={g.name}
      watch={(g.watch ?? []).map((w) => (w.recordType === "group" ? groups.get(w.id) : getBook(w.id))).filter(Boolean) as WatchBookOrGroup[]}
      drHeading={g.type === "Account" ? "Liabilities · Cr" : "Dr"}
      crHeading={g.type === "Account" ? "Assets · Dr" : "Cr"}
      net={g.type === "Account" ? "account" : "ledger"}
      crForwardLabel={g.type === "Account" ? "Trf. to Balance Sheet" : "Trf. to Capital A/c"}
      drForwardLabel={g.type === "Account" ? "Trf. to Balance Sheet" : "Trf. to Capital A/c"}
    />
  ));

  const bookPart = config.entries
    ? [...ledgers, ...accounts].map((book) => (
        <BookStatement key={book.id} book={book} names={names} groupName={groupName(book)} summary={singleBook} />
      ))
    : (
        <>
          <BalanceList id="list-ledgers" title="Ledgers" books={ledgers} groupName={groupName} />
          <BalanceList id="list-accounts" title="Accounts" books={accounts} groupName={groupName} />
        </>
      );

  if (singleBook) {
    return (
      <Document title={`${fy.company.name} · FY ${fy.name} · ${config.title}`} author="RNG Books">
        {frame("all", <><Cover fy={fy} config={config} />{bookPart}</>, `${fy.company.name} / ${fy.name}`)}
      </Document>
    );
  }

  return (
    <Document title={`${fy.company.name} · FY ${fy.name} · ${config.title}`} author="RNG Books">
      {frame("cover", <><Cover fy={fy} config={config} /><Contents sections={contents} /></>, `${fy.company.name} / ${fy.name}`)}
      {statements ? frame("statements", statements, "Statements") : null}
      {groupSummaries.length ? frame("summaries", groupSummaries, "Group summaries") : null}
      {(config.entries ? ledgers.length + accounts.length > 0 : true) ? frame("books", bookPart, config.entries ? "Books" : "Balances") : null}
    </Document>
  );
}

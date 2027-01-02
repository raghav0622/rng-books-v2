import { fireDateString } from "@/schema-utils";
import { transfersOf } from "../book/accountTransfers";
import { type Colour, NO_GROUP, bookColour, groupColours } from "../group/colours";
import { kindOfRecord } from "../utils/drcr";
import { alphabetical, byName } from "../utils/sortOrder";
import type { Book, BookEntry } from "../voucher/_schema";
import { balanceParts } from "./balances";
import { entryParts, singleBook, summaryParts } from "./bookPages";
import { combinedParts, groupFinder } from "./bookSummary";
import { combinedEntries, combinedPages, entriesId } from "./combined";
import type { FullFY, Report, ReportConfig } from "./config";
import { type ContentsBlock, CONTENTS_ID, firstPage } from "./firstPage";
import { cleanWords, textWidth } from "./letters";
import { C, FULL, HAIR, PAGE, drawRows, entryCount, some } from "./look";
import { MONTHS_ID, monthParts } from "./months";
import { type Part, type Place, layPages } from "./pages";
import type { Paper } from "./pdfFile";
import { shownGroups, statementParts } from "./statements";
import { transferParts } from "./transfers";

const TRANSFERS_ID = "account-transfers";
/** A report of so few things is found through without a list of them. */
const FEW = 6;

/** Names and narrations as they can be printed: one line, plain spaces and hyphens. */
function cleanYear(fy: FullFY): FullFY {
  const say = <T,>(words: T): T => (typeof words === "string" ? (cleanWords(words) as T) : words);
  const book = <T extends { name: string; transactions?: unknown[] }>(item: T): T => ({
    ...item,
    name: say(item.name),
    transactions: ((item.transactions ?? []) as BookEntry[]).map((entry) => (entry.particular || entry.reference ? { ...entry, particular: say(entry.particular), reference: say(entry.reference) } : entry)),
  });
  return {
    ...fy,
    company: { ...fy.company, name: say(fy.company.name) },
    accounts: fy.accounts.map(book),
    ledgers: fy.ledgers.map(book),
    groups: fy.groups.map((group) => ({ ...group, name: say(group.name) })),
  };
}

/** The books by their group's name, then by their own. */
const inGroups = (books: Book[], report: Report) =>
  (alphabetical(books) as Book[]).sort((a, b) => byName({ name: report.groupName(a) }, { name: report.groupName(b) }));

const hasSomething = (book: Book) => (book.transactions?.length ?? 0) > 0 || some(book.balance || 0);

/** One block of the contents for each group, with the page of every book. */
function bookBlocks(report: Report, books: Book[], mark: string, note: string): ContentsBlock[] {
  const groups = new Map<string, Book[]>();
  books.forEach((book) => groups.set(report.groupName(book), [...(groups.get(report.groupName(book)) ?? []), book]));
  return Array.from(groups, ([title, own]) => ({ title, note, ground: report.colourOf(own[0]).c, entries: own.map((book) => ({ id: mark + book.id, label: book.name })) }));
}

const madeAt = () => new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true });

/** The whole report: what goes in it, in which order, on which pages. */
export function makeReport(year: FullFY, config: ReportConfig): Paper {
  const fy = cleanYear(year);
  const books = new Map([...fy.accounts, ...fy.ledgers].map((book) => [book.id, book as Book]));
  const names = new Map(Array.from(books.values(), (book) => [book.id, book.name]));
  const groupNames = new Map(fy.groups.map((group) => [group.id, group.name]));
  const colours: Map<string, Colour> = groupColours(fy.groups);
  let places = new Map<string, Place>();
  const report: Report = {
    fy,
    config,
    books,
    names,
    colours,
    groupOf: groupFinder([...fy.accounts, ...fy.ledgers], fy.groups),
    groupName: (book) => groupNames.get(book.group) || "Ungrouped",
    colourOf: (book) => bookColour(book, colours) ?? NO_GROUP,
    pageOf: (id) => places.get(id)?.page,
  };

  const chosen = new Set(config.bookIds);
  let accounts = inGroups(fy.accounts.filter((book) => chosen.has(book.id)) as Book[], report);
  let ledgers = inGroups(fy.ledgers.filter((book) => chosen.has(book.id)) as Book[], report);
  const alone = !config.statements && !config.summaries && accounts.length + ledgers.length === 1;
  if (!alone && (config.entries || config.bookSummary)) {
    // A book with no entry and no balance only fills paper.
    accounts = accounts.filter(hasSomething);
    ledgers = ledgers.filter(hasSomething);
  }
  const all = [...accounts, ...ledgers];
  const transfers = config.transfers ? transfersOf(fy.accounts.filter((book) => chosen.has(book.id)) as Book[]) : [];
  const combined = config.bookSummary?.combined ? combinedParts(accounts, ledgers) : [];
  // One book: its figures and its summary stand over its own entries, under one heading.
  const both = config.entries && config.bookSummary?.separate;
  const single = all.length === 1 && (both || (alone && (config.entries || config.bookSummary?.separate))) ? all[0] : undefined;
  const separate = config.bookSummary?.separate && !single ? all : [];
  const balancesOnly = !config.entries && !config.bookSummary;
  const groups = shownGroups(report);
  const months = config.months ? monthParts(report, false) : [];

  const count = (list: unknown[]) => `${list.length} ${list.length === 1 ? "book" : "books"}`;
  const listed = config.entries || balancesOnly;
  const blocks: ContentsBlock[] = [
    {
      title: "Statements",
      entries: [
        ...(config.statements ? [{ id: "balance-sheet", label: "Balance Sheet" }, { id: "capital-account", label: "Capital A/c" }] : []),
        ...(months.length ? [{ id: MONTHS_ID, label: "Month by month" }] : []),
      ],
    },
    {
      title: "Groups, book by book",
      entries: (["Account", "Ledger"] as const).flatMap((type) => groups.filter((group) => group.type === type).map((group) => ({ id: "group-" + group.id, label: group.name, note: type === "Account" ? "Balance Sheet" : "Capital A/c" }))),
    },
    {
      title: "Summaries",
      entries: [
        ...combined.map((part) => ({ id: part.id, label: part.title, note: count(part.books) })),
        ...(config.bookSummary?.nested ? combined.map((part) => ({ id: entriesId(part.id), label: `${part.title}: entries by group` })) : []),
        // With entries as well, one line covers the summaries: each book is listed once, at its entries.
        ...(separate.length && config.entries
          ? [
              ...(accounts.length ? [{ id: "summaries-accounts", label: "Summary of each account", note: count(accounts) }] : []),
              ...(ledgers.length ? [{ id: "summaries-ledgers", label: "Summary of each ledger", note: count(ledgers) }] : []),
            ]
          : []),
      ],
    },
    ...(separate.length && !config.entries ? [...bookBlocks(report, accounts, "summary-", "account summaries"), ...bookBlocks(report, ledgers, "summary-", "ledger summaries")] : []),
    ...(listed ? bookBlocks(report, accounts, "book-", "accounts") : []),
    { title: "Between accounts", entries: transfers.length ? [{ id: TRANSFERS_ID, label: "Account to account", note: entryCount(transfers.length) }] : [] },
    ...(listed ? bookBlocks(report, ledgers, "book-", "ledgers") : []),
  ].filter((block) => block.entries.length);
  const index = config.index !== false && blocks.reduce((sum, block) => sum + block.entries.length, 0) > FEW;

  // The index has its page to itself, so what follows begins on the next.
  let begun = !index;
  const next = (parts: Part[]): Part[] => {
    if (!parts.length || begun) return parts;
    begun = true;
    return [{ ...parts[0], newPage: true }, ...parts.slice(1)];
  };
  /** A long list, a little smaller where that saves a page with only a few lines on it. */
  const dense = (wanted: unknown, make: (scale: number) => Part[], newPage?: Part["newPage"]): Part[] => {
    // Asked for more than once at the same size, while the pages are tried.
    const made = new Map<number, Part[]>();
    const once = (scale: number) => {
      const parts = made.get(scale) ?? make(scale);
      made.set(scale, parts);
      return parts;
    };
    return wanted ? [{ fit: { least: 0.92, most: 1, make: once }, newPage }] : [];
  };
  const each = (kind: "account" | "ledger", list: Book[], scale: number) => summaryParts(report, separate.length ? list : [], { id: `summaries-${kind}s`, title: `Summary of each ${kind}`, scale });
  const entries = config.entries && !single;

  const parts: Part[] = [
    ...firstPage(report, index ? blocks : null),
    ...next(statementParts(report)),
    ...next(months),
    ...next(
      dense(combined.length || separate.length, (scale) => [
        ...combined.flatMap((part) => combinedPages(report, part, { scale })),
        // Accounts first, then ledgers: one never fills a gap among the other.
        ...each("account", accounts, scale),
        ...each("ledger", ledgers, scale),
        // First what it all came to, then how.
        ...(config.bookSummary?.nested ? combined.flatMap((part) => combinedEntries(report, part, { scale })) : []),
      ])
    ),
    ...(balancesOnly && !single ? next(balanceParts(report, accounts, ledgers, false)) : []),
    // The entries begin on a page of their own, but never waste one for that.
    ...next(dense(single, (scale) => [singleBook(report, single!), ...(config.entries && single!.transactions.length ? entryParts(report, [single!], { bare: true, scale }) : [])], "free")),
    ...next(
      dense(
        (entries && accounts.length) || transfers.length,
        (scale) => [...(entries ? entryParts(report, accounts, { id: "accounts", title: "Accounts", scale }) : []), ...transferParts(report, transfers, TRANSFERS_ID, scale)],
        entries && accounts.length ? "free" : undefined
      )
    ),
    ...next(dense(entries && ledgers.length, (scale) => entryParts(report, ledgers, { id: "ledgers", title: "Ledgers", scale }), "free")),
  ];

  const { sheets, marks } = layPages(parts);
  places = marks;
  const what = `${fy.company.name} · FY ${fy.name} · ${config.title}`;
  const days = `${fireDateString(fy.fyStart)} to ${fireDateString(fy.fyEnd)}`;
  const made = `Made on ${madeAt()} · Dr and Cr the Indian way · amounts in ₹`;
  const left = PAGE.side;
  const end = PAGE.width - PAGE.side;
  return {
    title: what,
    author: "RNG Books",
    marks: Array.from(marks.values()),
    pages: sheets.map((sheet, at) => (pen) => {
      const size = 7.2;
      pen.text(what, left, 23, size, { color: C.muted });
      // On every page, so a loose sheet still says which days it covers.
      pen.text(days, end, 23, size, { bold: true, color: C.text, to: "right" });
      sheet.forEach(({ x, y, width, rows }) => drawRows(pen, rows, left + x, PAGE.top + y, width));
      const foot = PAGE.height - 15;
      pen.line(left, foot - 10, end, foot - 10, C.line, HAIR);
      pen.text(made, left, foot, size, { bold: true, color: C.text });
      const number = `Page ${at + 1} of ${sheets.length}`;
      pen.text(number, end, foot, size, { bold: true, color: C.ink, to: "right" });
      if (index && at > 0) {
        const back = "Contents";
        const wide = textWidth(back, size, true);
        const middle = left + FULL / 2;
        pen.text(back, middle, foot, size, { bold: true, color: C.text, to: "middle" });
        pen.line(middle - wide / 2, foot + 1.6, middle + wide / 2, foot + 1.6, C.faint, HAIR);
        pen.link(middle - wide / 2 - 8, foot - 9, wide + 16, 14, CONTENTS_ID);
      }
    }),
  };
}

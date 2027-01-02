import type { Company } from "../company/_schema";
import type { FY } from "../fy/_schema";
import type { Colour } from "../group/colours";
import type { Book } from "../voucher/_schema";
import type { GroupOf } from "./bookSummary";

/** What goes into one PDF or Excel file. Built by the Report drawer. */
export type ReportConfig = {
  title: string;
  /** Balance Sheet and Capital A/c. */
  statements: boolean;
  /** Statements of groups marked "summarize". */
  summaries: boolean;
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
  /** Entries between accounts, for the accounts in `bookIds`, after the accounts. */
  transfers?: boolean;
  /** Each head's money in every month, on a page of its own. */
  months?: boolean;
};

export type FullFY = FY & { company: Company };

/** What every part of the report looks things up in. */
export type Report = {
  fy: FullFY;
  config: ReportConfig;
  books: Map<string, Book>;
  names: Map<string, string>;
  /** For the heads of a summary: none for a book in no group of its own. */
  groupOf: GroupOf;
  groupName: (book: Pick<Book, "group">) => string;
  colourOf: (book: Pick<Book, "group">) => Colour;
  colours: Map<string, Colour>;
  /** On which page something is. Known when the pages are laid, so ask while drawing. */
  pageOf: (id: string) => number | undefined;
};

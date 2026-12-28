import { AccountBook } from "../account/_schema";
import { Company } from "../company/_schema";
import { Group } from "../group/_schema";
import type { CheckNote } from "../insights/checkNotes";
import { LedgerBook } from "../ledger/_schema";
import { BookEntry, Voucher } from "../voucher/_schema";
import type { SaveNote } from "./saves";

export type DeletedEntry = { at: Date; voucher: Voucher };

/** Header stored on fy/{id}. Lines live in subcollections so a book page can read one book. */
export type FyHeader = {
  id: string;
  companyId: string;
  userId: string;
  name: string;
  fyStart: Date;
  fyEnd: Date;
  locked?: boolean;
  capitalBackForward: number;
  capitalCarryFoward: number;
  accountsIds: string[];
  ledgersIds: string[];
  groupIds: string[];
  transactionIds: string[];
  storage: "split";
  /** Bumped on every successful save; used to detect stale tabs. */
  revision?: number;
  /** The last saves, oldest first, and what each one wrote (see saves.ts). */
  saves?: SaveNote[];
  /** "Fine" ticks and comments on the lines of Check books. */
  checkNotes?: CheckNote[];
  /** The last entries deleted by hand, newest first, so they can be put back later. */
  deletedEntries?: DeletedEntry[];
};

export type YearData = {
  header: FyHeader;
  company: Company;
  accounts: Record<string, AccountBook>;
  ledgers: Record<string, LedgerBook>;
  groups: Record<string, Group>;
  vouchers: Record<string, Voucher>;
  /** Entries changed here without reading their own document first: it has edit history that is not here. */
  unread?: Record<string, true>;
  entries: Record<string, BookEntry[]>;
  entriesLoaded: Record<string, true>;
  /** The stamp each book's loaded entries were read with; older than the book's own means read again. */
  entriesStamp?: Record<string, string | undefined>;
  /** Every voucher document is read (they alone hold the edit history). */
  vouchersLoaded: boolean;
  /** Every entry of the year is known, from the books or from its own document. */
  transactionsLoaded?: boolean;
};

export type YearStatus = "loading" | "ready" | "missing" | "error";

import { AccountBook } from "../account/_schema";
import { Company } from "../company/_schema";
import { Group } from "../group/_schema";
import { LedgerBook } from "../ledger/_schema";
import { BookEntry, Voucher } from "../voucher/_schema";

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
};

export type YearData = {
  header: FyHeader;
  company: Company;
  accounts: Record<string, AccountBook>;
  ledgers: Record<string, LedgerBook>;
  groups: Record<string, Group>;
  vouchers: Record<string, Voucher>;
  entries: Record<string, BookEntry[]>;
  entriesLoaded: Record<string, true>;
  vouchersLoaded: boolean;
};

export type YearStatus = "loading" | "ready" | "missing" | "error";

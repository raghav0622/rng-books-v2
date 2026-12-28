import { withCheckNotes, type CheckNote } from "../insights/checkNotes";
import { APIError } from "@/rng-resource";
import { cleanEmpty, fireDate, toFirestorePayload } from "@/schema-utils";
import dayjs from "dayjs";
import { doc, getDoc, getDocs, query, where } from "firebase/firestore";
import type { Firestore } from "firebase/firestore";
import { v4 as uuidv4 } from "uuid";
import { AccountBook, NewAccountBookPayload } from "../account/_schema";
import {
  CreateGroupPayload,
  Group,
  builtinGroupIdForType,
  isBuiltinGroupId,
} from "../group/_schema";
import { LedgerBook, NewLedgerBookPayload } from "../ledger/_schema";
import { isCapitalVoucher } from "../voucher/capital-pure";
import {
  Bill,
  Book,
  BookEntry,
  BookType,
  NewSimpleVoucerPayload,
  NewSpecialVoucerPayload,
  SimpleVoucher,
  SpecialVoucher,
  UpdateSimpleVoucher,
  UpdateSpecialVoucher,
  Voucher,
  EntryChange,
} from "../voucher/_schema";
import {
  Op,
  accountDocData,
  entryDocData,
  fyDoc,
  groupDocData,
  headerIndexData,
  ledgerDocData,
  voucherDocData,
  yearCollection,
} from "./io";
import { voucherOf } from "./docs";
import { lastChanges, withHistory } from "./history";
import { readEntries, unreadable } from "./readEntries";
import { newStamp, withSave } from "./saves";
import { YearData } from "./types";
import { capitalCarryForward, normalizeAccount, normalizeLedger } from "./watch";

/** Deleted entries kept to be put back; the header holds them, so not too many. */
const KEEP_DELETED = 100;

export { newStamp };

type BookRef = {
  primaryBook: string;
  primaryBookType?: string;
  secondaryBook?: string;
  secondaryBookType?: string;
};

function mentionsBook(entry: BookRef, bookId: string) {
  return entry.primaryBook === bookId || entry.secondaryBook === bookId;
}

function retagBookTypes<T extends BookRef>(
  entry: T,
  bookId: string,
  nextType: BookType
): T {
  return {
    ...entry,
    primaryBookType:
      entry.primaryBook === bookId ? nextType : entry.primaryBookType,
    secondaryBookType:
      entry.secondaryBook === bookId ? nextType : entry.secondaryBookType,
  };
}

function remapBookId<T extends { primaryBook: string; secondaryBook?: string }>(
  entry: T,
  from: string,
  to: string
): T {
  return {
    ...entry,
    primaryBook: entry.primaryBook === from ? to : entry.primaryBook,
    secondaryBook: entry.secondaryBook === from ? to : entry.secondaryBook,
  };
}

function mentionsBoth(
  entry: { primaryBook: string; secondaryBook?: string },
  left: string,
  right: string
) {
  return mentionsBook(entry, left) && mentionsBook(entry, right);
}

export function cloneYearData(data: YearData): YearData {
  return {
    header: toFirestorePayload(data.header),
    company: toFirestorePayload(data.company),
    accounts: toFirestorePayload(data.accounts),
    ledgers: toFirestorePayload(data.ledgers),
    groups: toFirestorePayload(data.groups),
    vouchers: toFirestorePayload(data.vouchers),
    unread: { ...data.unread },
    entries: toFirestorePayload(data.entries),
    entriesLoaded: { ...data.entriesLoaded },
    entriesStamp: { ...data.entriesStamp },
    transactionsLoaded: data.transactionsLoaded,
    vouchersLoaded: data.vouchersLoaded,
  };
}

/** A deleted entry with its place in each book, so Undo can put it back exactly. */
export type RemovedVoucher = {
  voucher: Voucher;
  positions: Record<string, number>;
  /** Its own document was not read: the server has edit history that is not here. */
  unread: boolean;
};

/** The entry as it was, added to its edit history (last 10 kept). */
export function withChange(previous: Voucher): EntryChange[] {
  const change = cleanEmpty({
    at: new Date(),
    amount: previous.amount,
    date: fireDate(previous.date),
    type: previous.type,
    particular: previous.particular || undefined,
    reference: previous.reference || undefined,
    primaryBook: previous.primaryBook,
    secondaryBook: previous.secondaryBook || undefined,
  }) as EntryChange;
  return lastChanges([...(previous.history ?? []), change]);
}

/** The form gives back a day, maybe at another time of it: the same day is no change. */
function keepSameDay<T extends Date>(before: T, after: T): T {
  return dayjs(fireDate(before)).isSame(fireDate(after), "day") ? before : after;
}

export class YearDraft {
  dirty = {
    header: false,
    accounts: new Set<string>(),
    ledgers: new Set<string>(),
    groups: new Set<string>(),
    vouchers: new Set<string>(),
    entries: new Set<string>(),
    deleteAccounts: new Set<string>(),
    deleteLedgers: new Set<string>(),
    deleteGroups: new Set<string>(),
    deleteVouchers: new Set<string>(),
    deleteEntries: new Set<string>(),
  };
  /** Deleted without reading their own document. */
  private deletedUnread = new Set<string>();

  constructor(
    public data: YearData,
    private db: Firestore,
    /** Entries deleted here that the server may still have: never taken from there again. */
    private gone: ReadonlySet<string> = new Set()
  ) {}

  isDirty() {
    const dirty = this.dirty;
    return (
      dirty.header ||
      dirty.accounts.size +
        dirty.ledgers.size +
        dirty.groups.size +
        dirty.vouchers.size +
        dirty.entries.size +
        dirty.deleteAccounts.size +
        dirty.deleteLedgers.size +
        dirty.deleteGroups.size +
        dirty.deleteVouchers.size +
        dirty.deleteEntries.size >
        0
    );
  }

  private touch() {
    if (this.data.header.locked) {
      throw new APIError("This year is locked.");
    }
  }

  private recomputeCapital() {
    const next = capitalCarryForward(this.data);
    if (next === this.data.header.capitalCarryFoward) {
      return;
    }
    this.data.header = { ...this.data.header, capitalCarryFoward: next };
    this.dirty.header = true;
  }

  accountView(id: string): AccountBook | undefined {
    const account = this.data.accounts[id];
    if (!account) {
      return undefined;
    }
    return normalizeAccount({
      ...account,
      transactions: this.data.entries[id] || [],
    });
  }

  ledgerView(id: string): LedgerBook | undefined {
    const ledger = this.data.ledgers[id];
    if (!ledger) {
      return undefined;
    }
    return normalizeLedger({
      ...ledger,
      transactions: this.data.entries[id] || [],
    });
  }

  bookView(id: string, type: string): Book | undefined {
    if (type === "account-book") {
      return this.accountView(id);
    }
    if (type === "ledger-book") {
      return this.ledgerView(id);
    }
    return undefined;
  }

  private requireBook(id: string, type: string): Book {
    const book = this.bookView(id, type);
    if (!book) {
      throw new APIError("That book is not in this year.");
    }
    return book;
  }

  getVoucher(id: string): Voucher | undefined {
    const stored = this.data.vouchers[id];
    if (stored) {
      return stored;
    }
    for (const rows of Object.values(this.data.entries)) {
      const found = rows.find((row) => row.id === id);
      if (found) {
        const { prevBalance, nextBalance, serial, ...voucher } = found;
        void prevBalance;
        void nextBalance;
        void serial;
        return voucher as Voucher;
      }
    }
    return undefined;
  }

  private bookOf(id: string) {
    return this.data.accounts[id] ?? this.data.ledgers[id];
  }

  /** Loaded, and not changed by another window or device since. */
  entriesFresh(id: string) {
    return !!this.data.entriesLoaded[id] && (this.dirty.entries.has(id) || this.data.entriesStamp?.[id] === this.bookOf(id)?.entriesStamp);
  }

  async ensureEntries(ids: string[]) {
    const wanted = Array.from(new Set(ids)).filter((id) => id && !this.entriesFresh(id));
    if (!wanted.length) {
      return;
    }
    const { found, unread } = await readEntries(
      this.db,
      this.data.header.id,
      this.data.header.userId,
      wanted.map((id) => this.bookOf(id) ?? { id })
    );
    found.forEach(({ rows, stamp }, id) => {
      if (this.dirty.entries.has(id) || this.dirty.deleteEntries.has(id)) {
        return;
      }
      this.data.entries[id] = rows;
      this.data.entriesLoaded[id] = true;
      this.data.entriesStamp = { ...this.data.entriesStamp, [id]: stamp };
    });
    if (unread.length) {
      throw unreadable();
    }
  }

  async ensureAllEntries() {
    await this.ensureEntries([...this.data.header.accountsIds, ...this.data.header.ledgersIds]);
  }

  /**
   * Every entry of the year for reading. The books hold them already, so only
   * those in no book (the opening capital) are read one by one.
   */
  async ensureTransactions() {
    await this.ensureAllEntries();
    if (!this.data.transactionsLoaded) {
      const known = new Set(Object.keys(this.data.vouchers));
      Object.values(this.data.entries).forEach((rows) => rows.forEach((row) => known.add(row.id)));
      const missing = this.data.header.transactionIds.filter((id) => !known.has(id));
      if (missing.length > 25) await this.ensureVouchers();
      else await Promise.all(missing.map((id) => this.ensureVoucher(id)));
      this.data.transactionsLoaded = true;
    }
  }

  /** Every voucher document, one read each: only for what needs their history or finds lost entries. */
  async ensureVouchers() {
    if (this.data.vouchersLoaded) {
      return;
    }
    const fyId = this.data.header.id;
    const userId = this.data.header.userId;
    const snap = await getDocs(
      query(yearCollection(this.db, fyId, "vouchers"), where("userId", "==", userId))
    );
    const next = { ...this.data.vouchers };
    const unread = { ...this.data.unread };
    snap.docs.forEach((row) => {
      if (this.gone.has(row.id) || this.dirty.deleteVouchers.has(row.id)) {
        return;
      }
      // One that is here is as new as the books, or newer: only its history may be short.
      if (!next[row.id]) next[row.id] = voucherOf(row.data());
      else if (unread[row.id]) next[row.id] = withHistory(next[row.id], voucherOf(row.data()).history);
      delete unread[row.id];
    });
    if (snap.metadata?.fromCache && this.data.header.transactionIds.some((id) => !next[id])) {
      throw unreadable();
    }
    this.data.vouchers = next;
    this.data.unread = unread;
    this.data.vouchersLoaded = true;
    this.data.transactionsLoaded = true;
  }

  /** Whether the entry's own document, with its edit history, was not read. */
  private isUnread(id: string) {
    return !this.data.vouchers[id] || !!this.data.unread?.[id];
  }

  /** One entry's own document (one read), for its edit history or for one that is in no book. */
  async ensureVoucher(id: string) {
    if (!this.isUnread(id) || this.gone.has(id) || this.dirty.deleteVouchers.has(id)) {
      return;
    }
    const snap = await getDoc(doc(yearCollection(this.db, this.data.header.id, "vouchers"), id)).catch((error) => {
      // Offline and never opened here: the entry itself is in its books.
      if (/offline|unavailable/i.test(String(error?.code ?? "") + String(error))) return null;
      throw error;
    });
    if (!snap?.exists()) {
      return;
    }
    const data = snap.data();
    if (data.userId !== this.data.header.userId) {
      return;
    }
    const read = voucherOf(data);
    const here = this.data.vouchers[id];
    this.data.vouchers = { ...this.data.vouchers, [id]: here ? withHistory(here, read.history) : read };
    const { [id]: _read, ...unread } = this.data.unread ?? {};
    this.data.unread = unread;
  }

  /** The books of `voucher` that are here but do not have it. */
  private booksWithout(voucher: Voucher): string[] {
    const ids = [voucher.primaryBook, voucher.secondaryBook].filter((id): id is string => !!id);
    // A book deleted since: the entry has nowhere to go.
    if (ids.some((id) => !this.bookOf(id))) return [];
    return ids.filter((id) => !(this.data.entries[id] ?? []).some((row) => row.id === voucher.id));
  }

  /** Entries that have their own document but are gone from a book. Load all entries and vouchers first. */
  lostEntries(): Voucher[] {
    return Object.values(this.data.vouchers).filter((voucher) => !isCapitalVoucher(voucher) && this.booksWithout(voucher).length > 0);
  }

  /** Put entries back in the books they are missing from. Gives how many could be put back. */
  putBack(vouchers: Voucher[]): number {
    this.touch();
    let count = 0;
    vouchers.forEach((voucher) => {
      const without = this.booksWithout(voucher);
      if (!without.length) return;
      const primary = this.requireBook(voucher.primaryBook, this.bookOf(voucher.primaryBook)!.recordType);
      if (without.includes(primary.id)) this.addEntry(primary, voucher);
      if (voucher.transacionCategory === "simple" && without.includes(voucher.secondaryBook)) {
        const secondary = this.requireBook(voucher.secondaryBook, this.bookOf(voucher.secondaryBook)!.recordType);
        this.addEntry(secondary, this.secondaryEntry(voucher as SimpleVoucher, primary, secondary));
      }
      this.addVoucher(voucher);
      count += 1;
    });
    this.forgetDeleted(vouchers.map((voucher) => voucher.id));
    return count;
  }

  /**
   * What was made here while another device saved: new groups and books, then
   * the entries. Gives the entries that have no place in the year any more.
   */
  bringIn({ groups, accounts, ledgers, vouchers }: { groups: Group[]; accounts: AccountBook[]; ledgers: LedgerBook[]; vouchers: Voucher[] }): Voucher[] {
    this.touch();
    groups.forEach((group) => {
      if (this.data.groups[group.id]) return;
      this.data.groups[group.id] = group;
      this.dirty.groups.add(group.id);
      this.rememberId("groupIds", group.id);
    });
    // A book of the same name made on both devices becomes one.
    const instead = new Map<string, string>();
    const add = <T extends Book>(book: T, there: Record<string, T>, set: (book: T) => void) => {
      if (this.bookOf(book.id)) return;
      const twin = Object.values(there).find((other) => other.name === book.name);
      if (twin) return void instead.set(book.id, twin.id);
      const { entriesStamp: _stamp, ...rest } = book;
      set({ ...rest, balance: 0, transactionCount: 0, lastTransactionDate: (book as AccountBook).openDate, transactions: [] } as unknown as T);
    };
    accounts.forEach((account) => add(account, this.data.accounts, (book) => this.setAccount(book)));
    ledgers.forEach((ledger) => add(ledger, this.data.ledgers, (book) => this.setLedger(book)));
    const placed = vouchers.map((voucher) => {
      let next = voucher as Voucher;
      instead.forEach((to, from) => {
        next = remapBookId(next, from, to);
      });
      return next;
    });
    // An opening goes only where there is none.
    const opened = (id: string) => (this.data.entries[id] ?? []).some((row) => row.transacionCategory === "open");
    this.putBack(placed.filter((voucher) => voucher.transacionCategory === "simple" || !opened(voucher.primaryBook)));
    const listed = () => new Set(this.data.header.transactionIds);
    // On the books' pages already, from a save that was cut off, but not in the year's own list.
    let there = listed();
    placed.forEach((voucher) => {
      if (there.has(voucher.id) || isCapitalVoucher(voucher)) return;
      const rows = [voucher.primaryBook, voucher.secondaryBook].filter((id): id is string => !!id).map((id) => this.data.entries[id] ?? []);
      if (rows.every((lines) => lines.some((row) => row.id === voucher.id))) this.addVoucher(voucher);
    });
    there = listed();
    return vouchers.filter((voucher) => !there.has(voucher.id));
  }

  private forgetDeleted(ids: string[]) {
    const kept = (this.data.header.deletedEntries ?? []).filter((item) => !ids.includes(item.voucher.id));
    if (kept.length === (this.data.header.deletedEntries ?? []).length) return;
    this.data.header = { ...this.data.header, deletedEntries: kept };
    this.dirty.header = true;
  }

  createAccount(payload: NewAccountBookPayload): AccountBook {
    this.touch();
    const accounts = Object.values(this.data.accounts);
    if (!payload.group?.trim()) {
      throw new APIError("Pick a group for this account.");
    }
    if (accounts.some((account) => account.name === payload.name)) {
      throw new APIError("Account Name already in use!");
    }
    if (
      payload.accountNumber &&
      accounts.some((account) => account.accountNumber === payload.accountNumber)
    ) {
      throw new APIError("Another account already has this account number.");
    }
    const openDate = payload.openDate ?? new Date();
    const account = cleanEmpty({
      balance: 0,
      group: payload.group,
      id: uuidv4(),
      locked: false,
      name: payload.name,
      open: true,
      openDate,
      recordType: "account-book",
      transactionCount: 0,
      transactions: [],
      accountNumber: payload.accountNumber,
      closeDate: undefined,
      ifscCode: payload.ifscCode,
      lastTransactionDate: openDate,
      description: payload.description,
    }) as AccountBook;
    this.data.accounts[account.id] = account;
    this.data.entries[account.id] = [];
    this.data.entriesLoaded[account.id] = true;
    this.dirty.accounts.add(account.id);
    this.rememberId("accountsIds", account.id);
    return this.accountView(account.id)!;
  }

  updateAccount(id: string, updater: (prev: AccountBook) => Partial<AccountBook>) {
    this.touch();
    const prev = this.accountView(id);
    if (!prev) {
      return;
    }
    const patch = updater(prev);
    if (patch.transactions) {
      this.recalc(
        this.requireBook(id, "account-book"),
        patch.transactions as BookEntry[]
      );
      const { transactions: _transactions, ...rest } = patch;
      if (Object.keys(rest).length > 0) {
        this.data.accounts[id] = cleanEmpty({
          ...this.data.accounts[id],
          ...rest,
          transactions: [],
        }) as AccountBook;
        this.dirty.accounts.add(id);
      }
      return;
    }
    this.data.accounts[id] = cleanEmpty({
      ...this.data.accounts[id],
      ...patch,
      transactions: [],
    }) as AccountBook;
    this.dirty.accounts.add(id);
  }

  setAccount(account: AccountBook) {
    this.touch();
    const normalized = normalizeAccount(account);
    const transactions = (normalized.transactions || []) as BookEntry[];
    this.data.accounts[account.id] = cleanEmpty({
      ...normalized,
      transactions: [],
    }) as AccountBook;
    this.data.entries[account.id] = transactions;
    this.data.entriesLoaded[account.id] = true;
    this.dirty.accounts.add(account.id);
    this.dirty.entries.add(account.id);
    this.dirty.deleteAccounts.delete(account.id);
    this.dirty.deleteEntries.delete(account.id);
    this.rememberId("accountsIds", account.id);
  }

  deleteAccount(id: string) {
    this.touch();
    if (!this.data.accounts[id]) {
      return;
    }
    delete this.data.accounts[id];
    this.dirty.accounts.delete(id);
    this.dirty.deleteAccounts.add(id);
    this.forgetId("accountsIds", id);
    this.dropEntriesIfOrphan(id);
  }

  createLedger(payload: NewLedgerBookPayload): LedgerBook {
    this.touch();
    const ledgers = Object.values(this.data.ledgers);
    if (!payload.group?.trim()) {
      throw new APIError("Pick a group for this ledger.");
    }
    if (ledgers.some((ledger) => ledger.name === payload.name)) {
      throw new APIError("Ledger Name already in use!");
    }
    const ledger = cleanEmpty({
      balance: 0,
      group: payload.group,
      id: uuidv4(),
      lastTransactionDate: undefined,
      locked: false,
      name: payload.name,
      recordType: "ledger-book",
      transactionCount: 0,
      transactions: [],
      description: payload.description || undefined,
    }) as LedgerBook;
    this.data.ledgers[ledger.id] = ledger;
    this.data.entries[ledger.id] = [];
    this.data.entriesLoaded[ledger.id] = true;
    this.dirty.ledgers.add(ledger.id);
    this.rememberId("ledgersIds", ledger.id);
    return this.ledgerView(ledger.id)!;
  }

  updateLedger(id: string, updater: (prev: LedgerBook) => Partial<LedgerBook>) {
    this.touch();
    const prev = this.ledgerView(id);
    if (!prev) {
      return;
    }
    const patch = updater(prev);
    if (patch.transactions) {
      this.recalc(
        this.requireBook(id, "ledger-book"),
        patch.transactions as BookEntry[]
      );
      const { transactions: _transactions, ...rest } = patch;
      if (Object.keys(rest).length > 0) {
        this.data.ledgers[id] = cleanEmpty({
          ...this.data.ledgers[id],
          ...rest,
          transactions: [],
        }) as LedgerBook;
        this.dirty.ledgers.add(id);
      }
      this.recomputeCapital();
      return;
    }
    this.data.ledgers[id] = cleanEmpty({
      ...this.data.ledgers[id],
      ...patch,
      transactions: [],
    }) as LedgerBook;
    this.dirty.ledgers.add(id);
    this.recomputeCapital();
  }

  setLedger(ledger: LedgerBook) {
    this.touch();
    const normalized = normalizeLedger(ledger);
    const transactions = (normalized.transactions || []) as BookEntry[];
    this.data.ledgers[ledger.id] = cleanEmpty({
      ...normalized,
      transactions: [],
    }) as LedgerBook;
    this.data.entries[ledger.id] = transactions;
    this.data.entriesLoaded[ledger.id] = true;
    this.dirty.ledgers.add(ledger.id);
    this.dirty.entries.add(ledger.id);
    this.dirty.deleteLedgers.delete(ledger.id);
    this.dirty.deleteEntries.delete(ledger.id);
    this.rememberId("ledgersIds", ledger.id);
    this.recomputeCapital();
  }

  deleteLedger(id: string) {
    this.touch();
    if (!this.data.ledgers[id]) {
      return;
    }
    delete this.data.ledgers[id];
    this.dirty.ledgers.delete(id);
    this.dirty.deleteLedgers.add(id);
    this.forgetId("ledgersIds", id);
    this.dropEntriesIfOrphan(id);
    this.recomputeCapital();
  }

  createGroup(payload: CreateGroupPayload): Group {
    this.touch();
    const groups = Object.values(this.data.groups);
    if (groups.some((group) => group.name === payload.name)) {
      throw new APIError("Group Name already in use!");
    }
    if (/^(balance sheet|capital a\/?c)$/i.test(payload.name.trim())) {
      throw new APIError("That name is reserved for a built-in group.");
    }
    const group = cleanEmpty({
      group: payload.group || builtinGroupIdForType(payload.type),
      id: uuidv4(),
      name: payload.name,
      recordType: "group",
      description: payload.description,
      balance: 0,
      editable: true,
      summarize: payload.summarize,
      type: payload.type,
      watch: [],
    }) as Group;
    this.data.groups[group.id] = group;
    this.dirty.groups.add(group.id);
    this.rememberId("groupIds", group.id);
    return group;
  }

  updateGroup(id: string, updater: (prev: Group) => Partial<Group>) {
    this.touch();
    const prev = this.data.groups[id];
    if (!prev) {
      return;
    }
    this.data.groups[id] = cleanEmpty({
      ...prev,
      ...updater(prev),
      watch: [],
    }) as Group;
    this.dirty.groups.add(id);
  }

  deleteGroup(id: string) {
    this.touch();
    const data = this.data.groups[id];
    if (!data || isBuiltinGroupId(id) || !data.editable) {
      return;
    }
    const groups = Object.values(this.data.groups);
    const parent = data.group ? this.data.groups[data.group] : undefined;
    const sibling = groups.find(
      (group) =>
        group.id !== id &&
        group.type === data.type &&
        group.group === (parent?.id ?? data.group)
    );
    const anySameType = groups.find(
      (group) =>
        group.id !== id && group.type === data.type && !isBuiltinGroupId(group.id)
    );
    const fallback =
      (parent && parent.id !== id ? parent.id : undefined) ||
      sibling?.id ||
      anySameType?.id ||
      builtinGroupIdForType(data.type);

    Object.values(this.data.ledgers).forEach((ledger) => {
      if (ledger.group === id) {
        this.updateLedger(ledger.id, () => ({ group: fallback }));
      }
    });
    Object.values(this.data.accounts).forEach((account) => {
      if (account.group === id) {
        this.updateAccount(account.id, () => ({ group: fallback }));
      }
    });
    groups.forEach((child) => {
      if (child.id !== id && child.group === id) {
        this.updateGroup(child.id, () => ({ group: fallback }));
      }
    });

    delete this.data.groups[id];
    this.dirty.groups.delete(id);
    this.dirty.deleteGroups.add(id);
    this.forgetId("groupIds", id);
  }

  private orientSimpleVoucher(voucher: SimpleVoucher): SimpleVoucher {
    if (
      voucher.primaryBook === voucher.secondaryBook &&
      voucher.primaryBookType === voucher.secondaryBookType
    ) {
      throw new APIError("Pick two different books.");
    }

    if (
      voucher.primaryBookType === "ledger-book" &&
      voucher.secondaryBookType === "account-book"
    ) {
      return {
        ...voucher,
        primaryBook: voucher.secondaryBook,
        secondaryBook: voucher.primaryBook,
        primaryBookType: voucher.secondaryBookType,
        secondaryBookType: voucher.primaryBookType,
      };
    }
    return voucher;
  }

  private validateSimple(payload: NewSimpleVoucerPayload): SimpleVoucher {
    const voucher = cleanEmpty({
      amount: payload.amount,
      date: payload.date,
      primaryBook: payload.primaryBook,
      primaryBookType: payload.primaryBookType,
      type: payload.type,
      particular: payload.particular,
      reference: payload.reference?.trim() || undefined,
      split: payload.split || undefined,
      twin: payload.twin || undefined,
      secondaryBook: payload.secondaryBook,
      secondaryBookType: payload.secondaryBookType,
      id: uuidv4(),
      transacionCategory: "simple",
    }) as SimpleVoucher;
    return this.orientSimpleVoucher(voucher);
  }

  private reconcileSimpleVoucher(voucher: SimpleVoucher) {
    const oriented = this.orientSimpleVoucher(voucher);
    const primary = this.requireBook(oriented.primaryBook, oriented.primaryBookType);
    const secondary = this.requireBook(
      oriented.secondaryBook,
      oriented.secondaryBookType
    );
    this.addVoucher(oriented);
    this.replaceEntry(oriented.primaryBook, oriented.primaryBookType, oriented);
    this.replaceEntry(
      oriented.secondaryBook,
      oriented.secondaryBookType,
      this.secondaryEntry(oriented, primary, secondary)
    );
  }

  private secondaryEntry(
    entry: SimpleVoucher,
    primaryBook: Book,
    secondaryBook: Book
  ): SimpleVoucher {
    const primaryType = primaryBook.recordType;
    const secondaryType = secondaryBook.recordType;
    if (
      (primaryType === "account-book" && secondaryType === "account-book") ||
      (primaryType === "ledger-book" && secondaryType === "ledger-book")
    ) {
      return {
        ...entry,
        primaryBook: secondaryBook.id,
        secondaryBook: primaryBook.id,
        type: entry.type === "CR" ? "DR" : "CR",
      };
    }
    return entry;
  }

  /**
   * `id` is set when it must be known before: a recurring entry has one fixed id
   * per month, so a month cannot be posted twice, and an entry with `bills` has
   * their files under its id already.
   */
  createSimpleVoucher(payload: NewSimpleVoucerPayload, id?: string, bills?: Bill[]) {
    this.touch();
    if (id && this.data.header.transactionIds.includes(id)) {
      throw new APIError("This entry is already posted.");
    }
    const draft = this.validateSimple(payload);
    const voucher: SimpleVoucher = { ...draft, ...(id ? { id } : null), ...(bills?.length ? { bills } : null) };
    const primary = this.requireBook(voucher.primaryBook, voucher.primaryBookType);
    const secondary = this.requireBook(
      voucher.secondaryBook,
      voucher.secondaryBookType
    );
    this.addVoucher(voucher);
    this.addEntry(primary, voucher);
    this.addEntry(
      secondary,
      this.secondaryEntry(voucher, primary, secondary)
    );
    return voucher;
  }

  createSpecialVoucher(payload: NewSpecialVoucerPayload): Voucher {
    this.touch();
    const voucher = cleanEmpty({ id: uuidv4(), ...payload }) as Voucher;
    this.addVoucher(voucher);
    if (!isCapitalVoucher(voucher)) {
      const book = this.requireBook(payload.primaryBook, payload.primaryBookType);
      this.addEntry(book, voucher);
    }
    return voucher;
  }

  deleteVoucher(data: Voucher | BookEntry) {
    this.touch();
    if (!isCapitalVoucher(data)) {
      if (
        data.primaryBookType === "account-book" ||
        data.primaryBookType === "ledger-book"
      ) {
        this.removeEntry(data.primaryBook, data.primaryBookType, data.id);
      }
      if (
        data.secondaryBook &&
        (data.secondaryBookType === "account-book" ||
          data.secondaryBookType === "ledger-book")
      ) {
        this.removeEntry(data.secondaryBook, data.secondaryBookType, data.id);
      }
    }
    this.removeVoucher(data.id);
  }

  /** Delete an entry and return what Undo needs. Load its books' entries first. */
  takeVoucher(data: Voucher | BookEntry): RemovedVoucher {
    const voucher = this.getVoucher(data.id);
    if (!voucher) {
      throw new APIError("This entry was already deleted.");
    }
    const unread = this.isUnread(data.id);
    const positions: Record<string, number> = {};
    [voucher.primaryBook, voucher.secondaryBook].forEach((bookId) => {
      const index = bookId
        ? (this.data.entries[bookId] || []).findIndex((row) => row.id === voucher.id)
        : -1;
      if (bookId && index >= 0) {
        positions[bookId] = index;
      }
    });
    this.deleteVoucher(voucher);
    const deletedEntries = [{ at: new Date(), voucher }, ...(this.data.header.deletedEntries ?? [])].slice(0, KEEP_DELETED);
    this.data.header = { ...this.data.header, deletedEntries };
    return { voucher, positions, unread };
  }

  restoreVoucher({ voucher, positions, unread }: RemovedVoucher) {
    this.touch();
    if (this.data.header.transactionIds.includes(voucher.id)) {
      return;
    }
    if (!isCapitalVoucher(voucher)) {
      const primary = this.requireBook(voucher.primaryBook, voucher.primaryBookType);
      this.addEntry(primary, voucher);
      if (voucher.transacionCategory === "simple") {
        const simple = voucher as SimpleVoucher;
        const secondary = this.requireBook(
          simple.secondaryBook,
          simple.secondaryBookType
        );
        this.addEntry(secondary, this.secondaryEntry(simple, primary, secondary));
      }
    }
    this.addVoucher(voucher);
    if (unread) this.data.unread = { ...this.data.unread, [voucher.id]: true };
    this.forgetDeleted([voucher.id]);
    Object.entries(positions).forEach(([bookId, index]) =>
      this.placeEntry(bookId, voucher.id, index)
    );
  }

  /** Put a row at `index` when the dates still allow it. */
  private placeEntry(bookId: string, voucherId: string, index: number) {
    const book = this.accountView(bookId) ?? this.ledgerView(bookId);
    if (!book) {
      return;
    }
    const rows = [...(book.transactions as BookEntry[])];
    const at = rows.findIndex((row) => row.id === voucherId);
    if (at < 0 || at === index || index > rows.length - 1) {
      return;
    }
    const [row] = rows.splice(at, 1);
    const time = fireDate(row.date).getTime();
    const before = rows[index - 1];
    const after = rows[index];
    if (
      (before && fireDate(before.date).getTime() > time) ||
      (after && fireDate(after.date).getTime() < time)
    ) {
      return;
    }
    rows.splice(index, 0, row);
    this.recalc(book, rows);
  }

  /** Puts these entries of one day one after the other, in this order, where the first of them stands. */
  keepTogether(bookId: string, ids: string[]) {
    const book = this.accountView(bookId) ?? this.ledgerView(bookId);
    if (!book) {
      return;
    }
    const rows = book.transactions as BookEntry[];
    const at = rows.findIndex((row) => ids.includes(row.id));
    const together = ids.flatMap((id) => rows.filter((row) => row.id === id));
    if (at < 0 || together.every((row, i) => rows[at + i] === row)) {
      return;
    }
    const others = rows.filter((row) => !ids.includes(row.id));
    others.splice(at, 0, ...together);
    this.recalc(book, others);
  }

  /** Bills are kept on the entry and on its row in both books. */
  setVoucherBills(id: string, bills: Bill[]) {
    this.touch();
    const voucher = this.getVoucher(id);
    if (!voucher) {
      throw new APIError("This entry was deleted.");
    }
    this.addVoucher({ ...voucher, bills } as Voucher);
    [voucher.primaryBook, voucher.secondaryBook].forEach((bookId) => {
      const book = bookId ? this.accountView(bookId) ?? this.ledgerView(bookId) : undefined;
      if (!book) {
        return;
      }
      this.recalc(
        book,
        (book.transactions as BookEntry[]).map((row) =>
          row.id === id ? ({ ...row, bills } as BookEntry) : row
        )
      );
    });
  }

  updateSimpleVoucher(previous: SimpleVoucher, payload: UpdateSimpleVoucher) {
    this.touch();
    const base = this.orientSimpleVoucher({ ...previous });
    const updated = this.orientSimpleVoucher({
      ...base,
      history: withChange(this.getVoucher(previous.id) ?? previous),
      amount: payload.amount,
      particular: payload.particular,
      reference: payload.reference?.trim() || undefined,
      split: ("split" in payload ? payload.split : base.split) || undefined,
      twin: ("twin" in payload ? payload.twin : base.twin) || undefined,
      type: payload.type,
      date: keepSameDay(base.date, payload.date),
      primaryBook: payload.primaryBook ?? base.primaryBook,
      primaryBookType: payload.primaryBookType ?? base.primaryBookType,
      secondaryBook: payload.secondaryBook,
      secondaryBookType: payload.secondaryBookType,
    });
    // Without a value they are not kept at all: the server would give them back as null.
    (["split", "twin", "reference"] as const).forEach((field) => updated[field] || delete updated[field]);
    const primary = this.requireBook(updated.primaryBook, updated.primaryBookType);
    const secondary = this.requireBook(
      updated.secondaryBook,
      updated.secondaryBookType
    );

    // An edit keeps the entry's serial: it goes back to its own place in each
    // book, unless a new date puts it before or after other days' entries.
    const places = [base.primaryBook, base.secondaryBook].map((bookId) => ({
      bookId,
      index: ((this.accountView(bookId) ?? this.ledgerView(bookId))?.transactions as BookEntry[] | undefined ?? []).findIndex(
        (row) => row.id === base.id
      ),
    }));

    this.removeEntry(base.primaryBook, base.primaryBookType, base.id);
    this.removeEntry(base.secondaryBook, base.secondaryBookType, base.id);
    this.addVoucher(updated);
    this.addEntry(primary, updated);
    this.addEntry(secondary, this.secondaryEntry(updated, primary, secondary));
    places.forEach(({ bookId, index }) => {
      if (index >= 0) this.placeEntry(bookId, base.id, index);
    });
  }

  updateSpecialVoucher(previous: SpecialVoucher, payload: UpdateSpecialVoucher) {
    this.touch();
    const updated = {
      ...previous,
      history: withChange(this.getVoucher(previous.id) ?? previous),
      amount: payload.amount,
      particular: payload.particular,
      type: payload.type,
      date: keepSameDay(previous.date, payload.date),
    } as SpecialVoucher;
    this.addVoucher(updated);
    if (isCapitalVoucher(previous)) {
      return;
    }
    if (
      previous.primaryBookType === "account-book" ||
      previous.primaryBookType === "ledger-book"
    ) {
      this.updateSpecialInBook(
        previous.primaryBook,
        previous.primaryBookType,
        updated
      );
    }
  }

  updateVoucher(id: string, updater: (current: Voucher) => Voucher) {
    this.touch();
    const current = this.getVoucher(id);
    if (!current) {
      return;
    }
    this.addVoucher(updater(current));
  }

  upsertCapitalOpen(signedAmount: number, date: Date) {
    this.touch();
    const existing = Object.values(this.data.vouchers).find(
      (voucher) =>
        isCapitalVoucher(voucher) && voucher.transacionCategory === "open"
    ) as SpecialVoucher | undefined;

    if (!Number.isFinite(signedAmount) || signedAmount === 0) {
      if (existing) {
        this.deleteVoucher(existing);
      }
      this.data.header = { ...this.data.header, capitalBackForward: 0 };
      this.dirty.header = true;
      this.recomputeCapital();
      return;
    }

    const particular = existing?.particular || "Opening capital";
    const type = signedAmount >= 0 ? "CR" : "DR";
    const amount = Math.abs(signedAmount);
    const next = cleanEmpty({
      id: existing?.id || uuidv4(),
      date,
      amount,
      type,
      particular,
      primaryBook: "capital",
      primaryBookType: "capital",
      secondaryBook: undefined,
      secondaryBookType: undefined,
      transacionCategory: "open",
    }) as SpecialVoucher;
    this.addVoucher(next);
    this.data.header = { ...this.data.header, capitalBackForward: signedAmount };
    this.dirty.header = true;
    this.recomputeCapital();
  }

  /** Only notes about the books, so a locked year takes them too. */
  setCheckNotes(changes: CheckNote[]) {
    this.data.header = { ...this.data.header, checkNotes: withCheckNotes(this.data.header.checkNotes ?? [], changes) };
    this.dirty.header = true;
  }

  moveEntry(bookId: string, type: BookType, transaction: BookEntry, direction: -1 | 1) {
    this.touch();
    const rows = [...(this.data.entries[bookId] || [])];
    const index = transaction.serial - 1;
    const swap = index + direction;
    if (!rows[index] || !rows[swap]) {
      return;
    }
    // The opening balance stays above the entries.
    if (rows[Math.min(index, swap)].transacionCategory === "open") {
      return;
    }
    const temp = rows[swap];
    rows[swap] = rows[index];
    rows[index] = temp;
    this.recalc(this.requireBook(bookId, type), rows);
  }

  convertLedgerToAccount(
    ledgerId: string,
    group: string,
    bank?: { accountNumber: string; ifscCode: string }
  ) {
    this.touch();
    const ledger = this.ledgerView(ledgerId);
    if (!ledger) {
      throw new APIError("That ledger is not in this year.");
    }
    if (Object.values(this.data.accounts).some((account) => account.name === ledger.name)) {
      throw new APIError("An account with this name already exists.");
    }
    const accountNumber = bank?.accountNumber.trim() ?? "";
    const ifscCode = bank?.ifscCode.trim() ?? "";
    if (
      accountNumber &&
      Object.values(this.data.accounts).some(
        (account) => !!account.accountNumber && account.accountNumber === accountNumber
      )
    ) {
      throw new APIError("Another account already has this account number.");
    }
    const convertedTransactions = (ledger.transactions || []).map((entry) =>
      retagBookTypes(entry, ledger.id, "account-book")
    );
    this.setAccount({
      id: ledger.id,
      name: ledger.name,
      description: ledger.description,
      group,
      recordType: "account-book",
      balance: ledger.balance,
      locked: ledger.locked,
      transactionCount: ledger.transactionCount,
      transactions: convertedTransactions,
      lastTransactionDate: ledger.lastTransactionDate,
      open: true,
      openDate: fireDate(this.data.header.fyStart),
      closeDate: undefined,
      accountNumber: accountNumber || undefined,
      ifscCode: ifscCode || undefined,
    } as AccountBook);
    this.retag(ledger.id, "account-book");
    this.deleteLedger(ledger.id);
  }

  convertAccountToLedger(accountId: string, group: string) {
    this.touch();
    const account = this.accountView(accountId);
    if (!account) {
      throw new APIError("That account is not in this year.");
    }
    if (Object.values(this.data.ledgers).some((ledger) => ledger.name === account.name)) {
      throw new APIError("A ledger with this name already exists.");
    }
    const convertedTransactions = (account.transactions || []).map((entry) =>
      retagBookTypes(entry, account.id, "ledger-book")
    );
    this.setLedger({
      id: account.id,
      name: account.name,
      description: account.description,
      group,
      recordType: "ledger-book",
      balance: account.balance,
      locked: account.locked,
      transactionCount: account.transactionCount,
      transactions: convertedTransactions,
      lastTransactionDate: account.lastTransactionDate,
    } as LedgerBook);
    this.retag(account.id, "ledger-book");
    this.deleteAccount(account.id);
  }

  mergeLedgers(sourceId: string, targetId: string) {
    this.touch();
    const source = this.ledgerView(sourceId);
    const target = this.ledgerView(targetId);
    if (!source || !target) {
      throw new APIError("Pick a ledger from this year.");
    }
    if (sourceId === targetId) {
      throw new APIError("Pick a different ledger to merge into.");
    }
    if (source.locked || target.locked) {
      throw new APIError("Unlock both ledgers before merging.");
    }

    const vouchers = Object.values(this.data.vouchers);
    const bridgeIds = vouchers
      .filter((voucher) => mentionsBoth(voucher, sourceId, targetId))
      .map((voucher) => voucher.id);
    bridgeIds.forEach((id) => {
      const voucher = this.getVoucher(id);
      if (voucher) {
        this.deleteVoucher(voucher);
      }
    });

    Object.values(this.data.vouchers).forEach((voucher) => {
      if (bridgeIds.includes(voucher.id) || !mentionsBook(voucher, sourceId)) {
        return;
      }
      this.updateVoucher(voucher.id, (current) => remapBookId(current, sourceId, targetId));
    });

    Object.values(this.data.accounts).forEach((account) => {
      const rows = this.data.entries[account.id] || [];
      if (!rows.some((entry) => mentionsBook(entry, sourceId))) {
        return;
      }
      this.updateAccount(account.id, () => ({
        transactions: rows
          .filter((entry) => !bridgeIds.includes(entry.id))
          .map((entry) =>
            mentionsBook(entry, sourceId) ? remapBookId(entry, sourceId, targetId) : entry
          ),
      }));
    });

    Object.values(this.data.ledgers).forEach((ledger) => {
      if (ledger.id === sourceId || ledger.id === targetId) {
        return;
      }
      const rows = this.data.entries[ledger.id] || [];
      if (!rows.some((entry) => mentionsBook(entry, sourceId))) {
        return;
      }
      this.updateLedger(ledger.id, () => ({
        transactions: rows
          .filter((entry) => !bridgeIds.includes(entry.id))
          .map((entry) =>
            mentionsBook(entry, sourceId) ? remapBookId(entry, sourceId, targetId) : entry
          ),
      }));
    });

    const merged = new Map<string, BookEntry>();
    (this.data.entries[targetId] || [])
      .filter((entry) => !bridgeIds.includes(entry.id))
      .forEach((entry) => {
        merged.set(
          entry.id,
          mentionsBook(entry, sourceId) ? remapBookId(entry, sourceId, targetId) : entry
        );
      });
    (this.data.entries[sourceId] || [])
      .filter((entry) => !bridgeIds.includes(entry.id))
      .forEach((entry) => {
        const next = remapBookId(entry, sourceId, targetId);
        if (!merged.has(next.id)) {
          merged.set(next.id, next);
        }
      });

    const sorted = Array.from(merged.values()).sort((left, right) => {
      const byDate = fireDate(left.date).getTime() - fireDate(right.date).getTime();
      if (byDate !== 0) {
        return byDate;
      }
      // Same day: keep the order the entries were posted in.
      const bySerial = (left.serial ?? 0) - (right.serial ?? 0);
      if (bySerial !== 0) {
        return bySerial;
      }
      return left.id.localeCompare(right.id);
    });
    this.recalc(this.requireBook(targetId, "ledger-book"), sorted);
    this.deleteLedger(sourceId);
  }

  /** Call before `operations`: the header gets its next revision and remembers what this save writes. */
  sign(id: string) {
    const { dirty } = this;
    const books = [dirty.accounts, dirty.ledgers, dirty.entries, dirty.deleteAccounts, dirty.deleteLedgers, dirty.deleteEntries];
    this.data.header = withSave(this.data.header, {
      id,
      books: Array.from(new Set(books.flatMap((ids) => Array.from(ids)))),
      groups: Array.from(new Set([...Array.from(dirty.groups), ...Array.from(dirty.deleteGroups)])),
    });
    this.dirty.header = true;
  }

  operations(): Op[] {
    const header = this.data.header;
    const userId = header.userId;
    const fyId = header.id;
    const ops: Op[] = [];
    // Changed entries get a new stamp, on the lines and on their book alike.
    this.dirty.entries.forEach((id) => {
      if (this.dirty.deleteEntries.has(id) || !this.data.entriesLoaded[id]) return;
      const stamp = newStamp();
      const books = this.data.accounts[id] ? this.data.accounts : this.data.ledgers;
      if (!books[id]) return;
      (books as Record<string, Book>)[id] = { ...books[id], entriesStamp: stamp } as Book;
      (this.data.accounts[id] ? this.dirty.accounts : this.dirty.ledgers).add(id);
      this.data.entriesStamp = { ...this.data.entriesStamp, [id]: stamp };
    });
    if (this.dirty.header) {
      ops.push({
        kind: "merge",
        ref: fyDoc(this.db, fyId),
        data: headerIndexData({
          ...header,
          capitalCarryFoward: capitalCarryForward(this.data),
        }),
      });
    }
    this.dirty.accounts.forEach((id) => {
      const account = this.data.accounts[id];
      if (!account) {
        return;
      }
      ops.push({
        kind: "set",
        ref: doc(yearCollection(this.db, fyId, "accounts"), id),
        data: accountDocData(account, userId, fyId),
      });
    });
    this.dirty.ledgers.forEach((id) => {
      const ledger = this.data.ledgers[id];
      if (!ledger) {
        return;
      }
      ops.push({
        kind: "set",
        ref: doc(yearCollection(this.db, fyId, "ledgers"), id),
        data: ledgerDocData(ledger, userId, fyId),
      });
    });
    this.dirty.groups.forEach((id) => {
      const group = this.data.groups[id];
      if (!group) {
        return;
      }
      ops.push({
        kind: "set",
        ref: doc(yearCollection(this.db, fyId, "groups"), id),
        data: groupDocData(group, userId, fyId),
      });
    });
    this.dirty.vouchers.forEach((id) => {
      const voucher = this.data.vouchers[id];
      if (!voucher) {
        return;
      }
      ops.push({
        kind: "set",
        ref: doc(yearCollection(this.db, fyId, "vouchers"), id),
        data: voucherDocData(voucher, userId, fyId),
        ...(this.data.unread?.[id] ? { more: true as const } : {}),
      });
    });
    this.dirty.entries.forEach((id) => {
      if (this.dirty.deleteEntries.has(id)) {
        return;
      }
      if (!this.data.entriesLoaded[id]) {
        return;
      }
      ops.push({
        kind: "set",
        ref: doc(yearCollection(this.db, fyId, "entries"), id),
        data: entryDocData(this.data.entries[id] || [], userId, fyId, this.data.entriesStamp?.[id]),
      });
    });
    this.dirty.deleteAccounts.forEach((id) => {
      ops.push({
        kind: "delete",
        ref: doc(yearCollection(this.db, fyId, "accounts"), id),
      });
    });
    this.dirty.deleteLedgers.forEach((id) => {
      ops.push({
        kind: "delete",
        ref: doc(yearCollection(this.db, fyId, "ledgers"), id),
      });
    });
    this.dirty.deleteGroups.forEach((id) => {
      ops.push({
        kind: "delete",
        ref: doc(yearCollection(this.db, fyId, "groups"), id),
      });
    });
    // Many at once go without their edit history: it would be one read for each.
    const withMore = this.deletedUnread.size <= 25;
    this.dirty.deleteVouchers.forEach((id) => {
      ops.push({
        kind: "delete",
        ref: doc(yearCollection(this.db, fyId, "vouchers"), id),
        ...(withMore && this.deletedUnread.has(id) ? { more: true as const } : {}),
      });
    });
    this.dirty.deleteEntries.forEach((id) => {
      ops.push({
        kind: "delete",
        ref: doc(yearCollection(this.db, fyId, "entries"), id),
      });
    });
    return ops;
  }

  private retag(bookId: string, nextType: BookType) {
    const voucherIds = new Set<string>();
    Object.values(this.data.vouchers).forEach((voucher) => {
      if (!mentionsBook(voucher, bookId)) {
        return;
      }
      voucherIds.add(voucher.id);
      this.addVoucher(retagBookTypes(voucher, bookId, nextType));
    });
    Object.values(this.data.accounts).forEach((account) => {
      if (account.id === bookId) {
        return;
      }
      const rows = this.data.entries[account.id] || [];
      if (!rows.some((entry) => mentionsBook(entry, bookId))) {
        return;
      }
      this.updateAccount(account.id, () => ({
        transactions: rows.map((entry) =>
          mentionsBook(entry, bookId) ? retagBookTypes(entry, bookId, nextType) : entry
        ),
      }));
    });
    Object.values(this.data.ledgers).forEach((ledger) => {
      if (ledger.id === bookId) {
        return;
      }
      const rows = this.data.entries[ledger.id] || [];
      if (!rows.some((entry) => mentionsBook(entry, bookId))) {
        return;
      }
      this.updateLedger(ledger.id, () => ({
        transactions: rows.map((entry) =>
          mentionsBook(entry, bookId) ? retagBookTypes(entry, bookId, nextType) : entry
        ),
      }));
    });
    voucherIds.forEach((id) => {
      const voucher = this.getVoucher(id);
      if (voucher?.transacionCategory === "simple") {
        this.reconcileSimpleVoucher(voucher as SimpleVoucher);
      }
    });
  }

  private addVoucher(voucher: Voucher) {
    const { id } = voucher;
    if (!this.data.vouchers[id] && this.data.header.transactionIds.includes(id)) this.data.unread = { ...this.data.unread, [id]: true };
    this.data.vouchers[voucher.id] = voucher;
    this.dirty.vouchers.add(voucher.id);
    this.dirty.deleteVouchers.delete(voucher.id);
    this.rememberId("transactionIds", voucher.id);
  }

  private removeVoucher(id: string) {
    if (this.isUnread(id)) this.deletedUnread.add(id);
    delete this.data.vouchers[id];
    this.dirty.vouchers.delete(id);
    this.dirty.deleteVouchers.add(id);
    this.forgetId("transactionIds", id);
  }

  private rememberId(
    key: "accountsIds" | "ledgersIds" | "groupIds" | "transactionIds",
    id: string
  ) {
    if (this.data.header[key].includes(id)) {
      return;
    }
    this.data.header = {
      ...this.data.header,
      [key]: [...this.data.header[key], id],
    };
    this.dirty.header = true;
  }

  private forgetId(
    key: "accountsIds" | "ledgersIds" | "groupIds" | "transactionIds",
    id: string
  ) {
    this.data.header = {
      ...this.data.header,
      [key]: this.data.header[key].filter((item) => item !== id),
    };
    this.dirty.header = true;
  }

  private dropEntriesIfOrphan(id: string) {
    if (this.data.accounts[id] || this.data.ledgers[id]) {
      return;
    }
    delete this.data.entries[id];
    delete this.data.entriesLoaded[id];
    this.dirty.entries.delete(id);
    this.dirty.deleteEntries.add(id);
  }

  private writeBook(
    book: Book,
    patch: {
      transactions: BookEntry[];
      balance: number;
      transactionCount: number;
      lastTransactionDate?: Date;
    }
  ) {
    if (!this.data.entriesLoaded[book.id]) {
      throw new APIError("Book entries are not loaded for this save.");
    }
    this.data.entries[book.id] = patch.transactions;
    this.data.entriesLoaded[book.id] = true;
    this.dirty.entries.add(book.id);
    this.dirty.deleteEntries.delete(book.id);
    const summary = cleanEmpty({
      balance: patch.balance,
      transactionCount: patch.transactionCount,
      lastTransactionDate: patch.lastTransactionDate,
      transactions: [],
    });
    if (book.recordType === "account-book") {
      this.data.accounts[book.id] = {
        ...this.data.accounts[book.id],
        ...summary,
      } as AccountBook;
      this.dirty.accounts.add(book.id);
      return;
    }
    this.data.ledgers[book.id] = {
      ...this.data.ledgers[book.id],
      ...summary,
    } as LedgerBook;
    this.dirty.ledgers.add(book.id);
    this.recomputeCapital();
  }

  private recalc(book: Book, transactions: BookEntry[]) {
    if (transactions.length === 0) {
      this.writeBook(book, {
        transactions: [],
        balance: 0,
        transactionCount: 0,
        lastTransactionDate: undefined,
      });
      return;
    }
    const next: BookEntry[] = [];
    transactions.forEach((val, index) => {
      const prevBalance = index === 0 ? 0 : next[index - 1].nextBalance;
      const nextBalance =
        val.type === "CR" ? prevBalance + val.amount : prevBalance - val.amount;
      next.push({
        ...val,
        serial: index + 1,
        prevBalance,
        nextBalance,
      });
    });
    const last = next[next.length - 1];
    this.writeBook(book, {
      transactions: next,
      balance: last.nextBalance,
      transactionCount: next.length,
      lastTransactionDate: last.date ? fireDate(last.date) : undefined,
    });
  }

  private addEntry(book: Book, transaction: Voucher) {
    const fresh = this.requireBook(book.id, book.recordType);
    const transactions = fresh.transactions as BookEntry[];
    const balance = fresh.balance;
    const transactionCount = fresh.transactionCount;
    const lastTransaction = transactions[transactions.length - 1];
    const lastTransDate = lastTransaction ? fireDate(lastTransaction.date) : undefined;
    const currentTransDate = fireDate(transaction.date);
    const appendEntry =
      transactionCount === 0 ||
      !lastTransDate ||
      dayjs(lastTransDate).isBefore(currentTransDate) ||
      dayjs(lastTransDate).isSame(currentTransDate);

    if (appendEntry) {
      const nextBalance =
        transaction.type === "CR"
          ? balance + transaction.amount
          : balance - transaction.amount;
      const row = cleanEmpty({
        ...transaction,
        nextBalance,
        serial: transactionCount + 1,
        prevBalance: balance,
      }) as BookEntry;
      this.recalc(fresh, [...transactions, row]);
      return;
    }

    const prevTransactionCount = transactions.filter(
      (row) =>
        dayjs(fireDate(row.date)).isBefore(currentTransDate) ||
        dayjs(fireDate(row.date)).isSame(currentTransDate)
    ).length;
    const row = cleanEmpty({
      ...transaction,
      nextBalance: 0,
      serial: prevTransactionCount + 1,
      prevBalance: 0,
    }) as BookEntry;
    const next = [...transactions];
    next.splice(prevTransactionCount, 0, row);
    this.recalc(fresh, next);
  }

  private removeEntry(bookId: string, bookType: BookType, transactionId: string) {
    const book = this.bookView(bookId, bookType);
    if (!book) {
      return;
    }
    const index = (book.transactions as BookEntry[]).findIndex(
      (row) => row.id === transactionId
    );
    if (index < 0) {
      return;
    }
    const next = [...(book.transactions as BookEntry[])];
    next.splice(index, 1);
    this.recalc(book, next);
  }

  private replaceEntry(bookId: string, bookType: BookType, voucher: Voucher) {
    const book = this.requireBook(bookId, bookType);
    const rows = [...(book.transactions as BookEntry[])];
    const index = rows.findIndex((row) => row.id === voucher.id);
    if (index < 0) {
      return;
    }
    const current = rows[index];
    const voucherDate = fireDate(voucher.date);
    const blank = {
      ...voucher,
      serial: 1,
      nextBalance: 0,
      prevBalance: 0,
    } as BookEntry;
    if (dayjs(fireDate(current.date)).isSame(voucherDate)) {
      rows[index] = blank;
      this.recalc(book, rows);
      return;
    }
    rows.splice(index, 1);
    const insertAt = rows.filter(
      (row) =>
        dayjs(fireDate(row.date)).isBefore(voucherDate) ||
        dayjs(fireDate(row.date)).isSame(voucherDate)
    ).length;
    rows.splice(insertAt, 0, blank);
    this.recalc(book, rows);
  }

  private updateSimpleInBook(
    bookId: string,
    bookType: BookType,
    voucher: SimpleVoucher
  ) {
    this.replaceEntry(bookId, bookType, voucher);
  }

  private updateSpecialInBook(
    bookId: string,
    bookType: BookType,
    voucher: SpecialVoucher
  ) {
    this.replaceEntry(bookId, bookType, voucher);
  }
}


import { fireDate, toFirestorePayload } from "@/schema-utils";
import type { AccountBook } from "../account/_schema";
import type { Group } from "../group/_schema";
import { readCheckNotes } from "../insights/checkNotes";
import type { LedgerBook } from "../ledger/_schema";
import type { BookEntry, Voucher } from "../voucher/_schema";
import { normalizeCapitalCarryFoward } from "./capital-header";
import { stampOf, type Op } from "./io";
import { readRevision } from "./revision";
import { readSaves } from "./saves";
import type { DeletedEntry, FyHeader, YearData } from "./types";

type Plain = Record<string, unknown>;

/** One write to the year, as plain data this device can keep. `at` is its place in the year; "" is the header. */
export type StoredOp = { kind: Op["kind"]; at: string; data?: Plain; more?: true };

export const storedOps = (ops: Op[]): StoredOp[] =>
  ops.map((op) => ({ kind: op.kind, at: op.ref.path.split("/").slice(2).join("/"), ...("data" in op ? { data: op.data } : {}), ...("more" in op && op.more ? { more: true } : {}) }));

/** Firestore gives its own dates back; the screen wants plain ones. */
export function readDeletedEntries(value: unknown): DeletedEntry[] {
  return Array.isArray(value) ? (toFirestorePayload(value) as DeletedEntry[]) : [];
}

export function headerOf(id: string, data: Plain): FyHeader {
  return {
    id,
    companyId: String(data.companyId),
    userId: String(data.userId),
    name: String(data.name),
    fyStart: fireDate(data.fyStart as Date),
    fyEnd: fireDate(data.fyEnd as Date),
    locked: Boolean(data.locked),
    capitalBackForward: Number(data.capitalBackForward || 0),
    capitalCarryFoward: normalizeCapitalCarryFoward(data),
    accountsIds: (data.accountsIds as string[]) || [],
    ledgersIds: (data.ledgersIds as string[]) || [],
    groupIds: (data.groupIds as string[]) || [],
    transactionIds: (data.transactionIds as string[]) || [],
    storage: "split",
    revision: readRevision(data.revision),
    saves: readSaves(data.saves),
    checkNotes: readCheckNotes(data.checkNotes),
    deletedEntries: readDeletedEntries(data.deletedEntries),
  };
}

/** A book or group from its document: the owner and the empty lists left out, the entries' stamp read. */
export function bookOf<T>(data: Plain): T {
  const { userId: _userId, fyId: _fyId, transactions, watch: _watch, ...rest } = data;
  const entriesStamp = stampOf(transactions);
  return toFirestorePayload(entriesStamp ? { ...rest, entriesStamp } : rest) as T;
}

export function voucherOf(data: Plain): Voucher {
  const { userId: _userId, fyId: _fyId, ...voucher } = data;
  return toFirestorePayload(voucher) as unknown as Voucher;
}

/**
 * The year to make a change on. Only the lists are copied: a change puts a new
 * record in its place and never writes into the old one.
 */
export const draftOf = (data: YearData): YearData => ({
  ...data,
  accounts: { ...data.accounts },
  ledgers: { ...data.ledgers },
  groups: { ...data.groups },
  vouchers: { ...data.vouchers },
  unread: { ...data.unread },
  entries: { ...data.entries },
  entriesLoaded: { ...data.entriesLoaded },
  entriesStamp: { ...data.entriesStamp },
});

/** The year as it is after these writes. */
export function withDocs(data: YearData, ops: StoredOp[]): YearData {
  const next = draftOf(data);
  ops.forEach(({ kind, at, data: written = {}, more }) => {
    const [name, id] = at.split("/") as [string, string];
    const gone = kind === "delete";
    if (!name) {
      const { locked } = next.header;
      next.header = { ...headerOf(next.header.id, { ...next.header, ...written }), locked };
    } else if (name === "entries") {
      if (gone) {
        delete next.entries[id];
        delete next.entriesLoaded[id];
        delete next.entriesStamp![id];
      } else {
        next.entries[id] = toFirestorePayload(written.transactions ?? []) as BookEntry[];
        next.entriesLoaded[id] = true;
        next.entriesStamp![id] = written.stamp as string | undefined;
      }
    } else if (name === "vouchers") {
      if (gone) delete next.vouchers[id];
      else next.vouchers[id] = voucherOf(written);
      if (more && !gone) next.unread![id] = true;
      else delete next.unread![id];
    } else if (name === "accounts" || name === "ledgers" || name === "groups") {
      const isNew = !next.accounts[id] && !next.ledgers[id];
      if (gone) delete next[name][id];
      else (next[name] as Record<string, AccountBook | LedgerBook | Group>)[id] = bookOf(written);
      // A book just made has no entries to read.
      if (name !== "groups" && isNew && written.transactionCount === 0 && !next.entriesLoaded[id]) {
        next.entries[id] = [];
        next.entriesLoaded[id] = true;
      }
    }
  });
  return next;
}

/** Whether rows kept with this stamp are the ones the book has now. */
export function rowsBelong(book: AccountBook | LedgerBook | undefined, rows: BookEntry[], stamp: string | undefined): boolean {
  if (!book || book.entriesStamp !== stamp) return false;
  // A book last written before stamps: the number of entries and the balance tell.
  return !!stamp || ((book.transactionCount ?? 0) === rows.length && (book.balance ?? 0) === (rows[rows.length - 1]?.nextBalance ?? 0));
}

/** `target` with the rows `from` holds, where they are still those of the book. */
export function withFreshRows(target: YearData, from: YearData): YearData {
  const next = draftOf(target);
  Object.keys(from.entriesLoaded).forEach((id) => {
    const book = next.accounts[id] ?? next.ledgers[id];
    const stamp = from.entriesStamp?.[id];
    const has = next.entriesLoaded[id] && next.entriesStamp?.[id] === book?.entriesStamp;
    if (has || !rowsBelong(book, from.entries[id] ?? [], stamp)) return;
    next.entries[id] = from.entries[id] ?? [];
    next.entriesLoaded[id] = true;
    next.entriesStamp![id] = stamp;
  });
  return next;
}

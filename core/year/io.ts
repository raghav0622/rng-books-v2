import { cleanEmpty, fireDate, toFirestorePayload } from "@/schema-utils";
import {
  Firestore,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  writeBatch,
  type DocumentReference,
  where,
} from "firebase/firestore";
import { AccountBook } from "../account/_schema";
import { FY } from "../fy/_schema";
import { Group, normalizeGroups } from "../group/_schema";
import { LedgerBook } from "../ledger/_schema";
import { BookEntry, Voucher } from "../voucher/_schema";
import { docOwnedByUser } from "../ownership";
import { FyHeader } from "./types";
import { normalizeAccount, normalizeLedger } from "./watch";

const CHUNK = 400;

export type Op =
  | { kind: "set"; ref: DocumentReference; data: Record<string, unknown> }
  | { kind: "merge"; ref: DocumentReference; data: Record<string, unknown> }
  | { kind: "delete"; ref: DocumentReference };

export function fyDoc(db: Firestore, fyId: string) {
  return doc(db, "fy", fyId);
}

export function yearCollection(
  db: Firestore,
  fyId: string,
  name: "accounts" | "ledgers" | "groups" | "vouchers" | "entries"
) {
  return collection(db, "fy", fyId, name);
}

export function isSplitHeader(data: Record<string, unknown> | undefined) {
  return data?.storage === "split";
}

export async function commitOps(db: Firestore, ops: Op[]) {
  for (let index = 0; index < ops.length; index += CHUNK) {
    const batch = writeBatch(db);
    ops.slice(index, index + CHUNK).forEach((op) => {
      if (op.kind === "delete") {
        batch.delete(op.ref);
      } else if (op.kind === "merge") {
        batch.set(op.ref, op.data, { merge: true });
      } else {
        batch.set(op.ref, op.data);
      }
    });
    await batch.commit();
  }
}

/**
 * Offline: hand every batch to Firestore at once. Each lands in the device's
 * write queue straight away and is sent when the connection is back, even if
 * the app is closed in between. The promise settles only once they are sent.
 */
export function queueOps(db: Firestore, ops: Op[]): Promise<void> {
  const commits: Promise<void>[] = [];
  for (let index = 0; index < ops.length; index += CHUNK) {
    const batch = writeBatch(db);
    ops.slice(index, index + CHUNK).forEach((op) => {
      if (op.kind === "delete") {
        batch.delete(op.ref);
      } else if (op.kind === "merge") {
        batch.set(op.ref, op.data, { merge: true });
      } else {
        batch.set(op.ref, op.data);
      }
    });
    commits.push(batch.commit());
  }
  return Promise.all(commits).then(() => undefined);
}

/** True when the connection drops before the server has answered. */
export function untilSentOrOffline(sent: Promise<void>): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const offline = () => finish(() => resolve(true));
    const finish = (settle: () => void) => {
      window.removeEventListener("offline", offline);
      settle();
    };
    window.addEventListener("offline", offline);
    sent.then(
      () => finish(() => resolve(false)),
      (error) => finish(() => reject(error))
    );
  });
}

function withoutLines<T extends { transactions?: unknown; entriesStamp?: string }>(book: T) {
  const { transactions: _transactions, entriesStamp: _stamp, ...summary } = book;
  return summary;
}

export function accountDocData(
  account: AccountBook,
  userId: string,
  fyId: string
) {
  return {
    ...toFirestorePayload(
      cleanEmpty({
        ...withoutLines(account),
        transactions: [],
      })
    ),
    ...stampField(account),
    userId,
    fyId,
  };
}

/**
 * The entries' stamp is kept in the book's own (always empty) list: an older
 * version of the app writes that list empty, which takes the stamp away, so its
 * change is noticed too.
 */
const stampField = (book: { entriesStamp?: string }) =>
  book.entriesStamp ? { transactions: [book.entriesStamp] } : {};

export const stampOf = (transactions: unknown): string | undefined =>
  Array.isArray(transactions) && typeof transactions[0] === "string" ? transactions[0] : undefined;

export function ledgerDocData(ledger: LedgerBook, userId: string, fyId: string) {
  return {
    ...toFirestorePayload(
      cleanEmpty({
        ...withoutLines(ledger),
        transactions: [],
      })
    ),
    ...stampField(ledger),
    userId,
    fyId,
  };
}

export function groupDocData(group: Group, userId: string, fyId: string) {
  return {
    ...toFirestorePayload(
      cleanEmpty({
        ...group,
        watch: [],
        balance: group.balance || 0,
      })
    ),
    userId,
    fyId,
  };
}

export function voucherDocData(voucher: Voucher, userId: string, fyId: string) {
  return {
    ...toFirestorePayload(cleanEmpty({ ...voucher })),
    userId,
    fyId,
  };
}

export function entryDocData(
  transactions: BookEntry[],
  userId: string,
  fyId: string,
  stamp?: string
) {
  // Edit history stays on the voucher; book lines would only grow with it.
  const lines = transactions.map((row) => {
    if (!("history" in row)) return row;
    const { history: _history, ...line } = row as BookEntry & { history?: unknown };
    return line;
  });
  return {
    userId,
    fyId,
    transactions: toFirestorePayload(lines) || [],
    ...(stamp ? { stamp } : {}),
  };
}

export function headerIndexData(header: FyHeader) {
  return toFirestorePayload({
    id: header.id,
    companyId: header.companyId,
    userId: header.userId,
    name: header.name,
    fyStart: fireDate(header.fyStart),
    fyEnd: fireDate(header.fyEnd),
    capitalBackForward: header.capitalBackForward || 0,
    capitalCarryFoward: header.capitalCarryFoward || 0,
    accountsIds: header.accountsIds,
    ledgersIds: header.ledgersIds,
    groupIds: header.groupIds,
    transactionIds: header.transactionIds,
    storage: "split" as const,
    revision: header.revision ?? 0,
    // Left out when not known, so a save never wipes what is stored.
    checkNotes: header.checkNotes,
    deletedEntries: header.deletedEntries,
  });
}

/** Create or replace a year in the split shape. Does not write embedded arrays. */
export async function syncFullYear(db: Firestore, fy: FY) {
  const userId = fy.userId;
  const fyId = fy.id;
  const ref = fyDoc(db, fyId);
  const groups = normalizeGroups(fy.groups || []).map((group) => ({
    ...group,
    watch: [],
    balance: 0,
  }));
  const accounts = (fy.accounts || []).map((account) => normalizeAccount(account));
  const ledgers = (fy.ledgers || []).map((ledger) => normalizeLedger(ledger));
  const vouchers = fy.transactions || [];

  const ops: Op[] = [
    {
      kind: "set",
      ref,
      data: {
        ...headerIndexData({
          id: fy.id,
          companyId: fy.companyId,
          userId,
          name: fy.name,
          fyStart: fireDate(fy.fyStart),
          fyEnd: fireDate(fy.fyEnd),
          locked: fy.locked,
          capitalBackForward: fy.capitalBackForward || 0,
          capitalCarryFoward: fy.capitalCarryFoward || 0,
          accountsIds: accounts.map((account) => account.id),
          ledgersIds: ledgers.map((ledger) => ledger.id),
          groupIds: groups.map((group) => group.id),
          transactionIds: vouchers.map((voucher) => voucher.id),
          storage: "split",
          checkNotes: fy.checkNotes,
          deletedEntries: fy.deletedEntries,
        }),
        locked: Boolean(fy.locked),
      },
    },
  ];

  accounts.forEach((account) => {
    ops.push({
      kind: "set",
      ref: doc(yearCollection(db, fyId, "accounts"), account.id),
      data: accountDocData(account, userId, fyId),
    });
    ops.push({
      kind: "set",
      ref: doc(yearCollection(db, fyId, "entries"), account.id),
      data: entryDocData(account.transactions || [], userId, fyId, account.entriesStamp),
    });
  });

  ledgers.forEach((ledger) => {
    ops.push({
      kind: "set",
      ref: doc(yearCollection(db, fyId, "ledgers"), ledger.id),
      data: ledgerDocData(ledger, userId, fyId),
    });
    ops.push({
      kind: "set",
      ref: doc(yearCollection(db, fyId, "entries"), ledger.id),
      data: entryDocData(ledger.transactions || [], userId, fyId, ledger.entriesStamp),
    });
  });

  groups.forEach((group) => {
    ops.push({
      kind: "set",
      ref: doc(yearCollection(db, fyId, "groups"), group.id),
      data: groupDocData(group, userId, fyId),
    });
  });

  vouchers.forEach((voucher) => {
    ops.push({
      kind: "set",
      ref: doc(yearCollection(db, fyId, "vouchers"), voucher.id),
      data: voucherDocData(voucher, userId, fyId),
    });
  });

  await commitOps(db, ops);
  await deleteMissing(db, fyId, userId, "accounts", accounts.map((row) => row.id));
  await deleteMissing(db, fyId, userId, "ledgers", ledgers.map((row) => row.id));
  await deleteMissing(db, fyId, userId, "groups", groups.map((row) => row.id));
  await deleteMissing(
    db,
    fyId,
    userId,
    "vouchers",
    vouchers.map((row) => row.id)
  );
  await deleteMissing(db, fyId, userId, "entries", [
    ...accounts.map((row) => row.id),
    ...ledgers.map((row) => row.id),
  ]);
}

async function deleteMissing(
  db: Firestore,
  fyId: string,
  userId: string,
  name: "accounts" | "ledgers" | "groups" | "vouchers" | "entries",
  keep: string[]
) {
  const snap = await getDocs(
    query(yearCollection(db, fyId, name), where("userId", "==", userId))
  );
  const keepSet = new Set(keep);
  const ops: Op[] = [];
  snap.docs.forEach((row) => {
    if (!keepSet.has(row.id)) {
      ops.push({ kind: "delete", ref: row.ref });
    }
  });
  await commitOps(db, ops);
}

/** Remove everything stored under a year (books, entries, vouchers, groups). The year doc itself stays. */
export async function deleteYearData(db: Firestore, fyId: string, userId: string) {
  for (const name of ["entries", "vouchers", "accounts", "ledgers", "groups"] as const) {
    await deleteMissing(db, fyId, userId, name, []);
  }
}

export async function readOwnedDoc<T>(
  ref: DocumentReference,
  userId: string
): Promise<T | null> {
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    return null;
  }
  const data = snap.data() as T & { userId?: string };
  if (!docOwnedByUser(data.userId, userId)) {
    return null;
  }
  return data;
}

export function stripBook<T extends { transactions?: BookEntry[] }>(data: T) {
  const { transactions: _transactions, ...summary } = data as T & {
    userId?: string;
    fyId?: string;
  };
  delete (summary as { userId?: string }).userId;
  delete (summary as { fyId?: string }).fyId;
  return summary as T;
}

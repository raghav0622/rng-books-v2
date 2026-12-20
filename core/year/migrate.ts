import { fireDate, toFirestorePayload } from "@/schema-utils";
import {
  Firestore,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { AccountBook } from "../account/_schema";
import { FY } from "../fy/_schema";
import { Group, normalizeGroups } from "../group/_schema";
import { LedgerBook } from "../ledger/_schema";
import { BookEntry, Voucher } from "../voucher/_schema";
import {
  accountDocData,
  commitOps,
  entryDocData,
  fyDoc,
  groupDocData,
  headerIndexData,
  isSplitHeader,
  ledgerDocData,
  voucherDocData,
  yearCollection,
  type Op,
} from "./io";
import { docOwnedByUser } from "../ownership";
import { normalizeCapitalCarryFoward } from "./capital-header";
import { readRevision } from "./revision";
import { FyHeader } from "./types";
import { normalizeAccount, normalizeLedger } from "./watch";

export async function ensureSplitYear(
  db: Firestore,
  fyId: string,
  userId: string
): Promise<boolean> {
  const ref = fyDoc(db, fyId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    return false;
  }
  const data = snap.data() as Record<string, unknown>;
  if (!docOwnedByUser(data.userId as string | undefined, userId)) {
    return false;
  }
  if (isSplitHeader(data)) {
    return true;
  }

  const fy = toFirestorePayload({
    ...data,
    id: snap.id,
  }) as FY;

  const groups = normalizeGroups(fy.groups || []).map((group) => ({
    ...group,
    watch: [],
    balance: 0,
  })) as Group[];
  const accounts = (fy.accounts || []).map((account) => normalizeAccount(account));
  const ledgers = (fy.ledgers || []).map((ledger) => normalizeLedger(ledger));
  const vouchers = (fy.transactions || []) as Voucher[];

  const header: FyHeader = {
    id: fy.id,
    companyId: fy.companyId,
    userId: fy.userId,
    name: fy.name,
    fyStart: fireDate(fy.fyStart),
    fyEnd: fireDate(fy.fyEnd),
    locked: fy.locked,
    capitalBackForward: fy.capitalBackForward || 0,
    capitalCarryFoward: fy.capitalCarryFoward || 0,
    accountsIds: accounts.map((row) => row.id),
    ledgersIds: ledgers.map((row) => row.id),
    groupIds: groups.map((row) => row.id),
    transactionIds: vouchers.map((row) => row.id),
    storage: "split",
  };

  const ops: Op[] = [
    {
      kind: "merge",
      ref,
      data: headerIndexData(header),
    },
  ];

  accounts.forEach((account) => {
    const transactions = (account.transactions || []) as BookEntry[];
    ops.push({
      kind: "set",
      ref: doc(collection(db, "fy", fyId, "accounts"), account.id),
      data: accountDocData({ ...account, transactions: [] }, userId, fyId),
    });
    ops.push({
      kind: "set",
      ref: doc(collection(db, "fy", fyId, "entries"), account.id),
      data: entryDocData(transactions, userId, fyId),
    });
  });

  ledgers.forEach((ledger) => {
    const transactions = (ledger.transactions || []) as BookEntry[];
    ops.push({
      kind: "set",
      ref: doc(collection(db, "fy", fyId, "ledgers"), ledger.id),
      data: ledgerDocData({ ...ledger, transactions: [] }, userId, fyId),
    });
    ops.push({
      kind: "set",
      ref: doc(collection(db, "fy", fyId, "entries"), ledger.id),
      data: entryDocData(transactions, userId, fyId),
    });
  });

  groups.forEach((group) => {
    ops.push({
      kind: "set",
      ref: doc(collection(db, "fy", fyId, "groups"), group.id),
      data: groupDocData(group, userId, fyId),
    });
  });

  vouchers.forEach((voucher) => {
    ops.push({
      kind: "set",
      ref: doc(collection(db, "fy", fyId, "vouchers"), voucher.id),
      data: voucherDocData(voucher, userId, fyId),
    });
  });

  await commitOps(db, ops);
  return true;
}

export async function readSplitHeader(
  db: Firestore,
  fyId: string,
  userId: string
): Promise<FyHeader | null> {
  const snap = await getDoc(fyDoc(db, fyId));
  if (!snap.exists()) {
    return null;
  }
  const data = snap.data() as Record<string, unknown>;
  if (!docOwnedByUser(data.userId as string | undefined, userId) || !isSplitHeader(data)) {
    return null;
  }
  return {
    id: snap.id,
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
  };
}

export async function loadSummaryMaps<T extends { id: string }>(
  db: Firestore,
  fyId: string,
  userId: string,
  name: "accounts" | "ledgers" | "groups"
) {
  const snap = await getDocs(
    query(collection(db, "fy", fyId, name), where("userId", "==", userId))
  );
  return summaryMapFromDocs<T>(snap.docs);
}

/** Same shape loadSummaryMaps returns, built from docs already in hand (e.g. a listener). */
export function summaryMapFromDocs<T extends { id: string }>(
  docs: { id: string; data: () => unknown }[]
) {
  const map: Record<string, T> = {};
  docs.forEach((row) => {
    const { userId: _userId, fyId: _fyId, transactions, watch, ...rest } =
      row.data() as Record<string, unknown>;
    void transactions;
    void watch;
    map[row.id] = cleanDoc(rest) as T;
  });
  return map;
}

function cleanDoc<T>(value: Record<string, unknown>) {
  const out = toFirestorePayload(value);
  return out as T;
}

/**
 * Read a whole year for a backup. Never writes: a year still in the old
 * one-document shape is read as it is instead of being converted.
 */
export async function readYearForBackup(
  db: Firestore,
  fyId: string,
  userId: string
): Promise<FY | null> {
  const snap = await getDoc(fyDoc(db, fyId));
  if (!snap.exists()) {
    return null;
  }
  const data = snap.data() as Record<string, unknown>;
  if (!docOwnedByUser(data.userId as string | undefined, userId)) {
    return null;
  }
  if (isSplitHeader(data)) {
    return loadSplitYearAsFy(db, fyId, userId);
  }
  return toFirestorePayload({ ...data, id: snap.id }) as unknown as FY;
}

/** Load a split (or migrated) year with books, entries, and vouchers for server-side FY ops. */
export async function loadSplitYearAsFy(
  db: Firestore,
  fyId: string,
  userId: string
): Promise<FY | null> {
  const header = await readSplitHeader(db, fyId, userId);
  if (!header) {
    return null;
  }

  const [accountsMap, ledgersMap, groupsMap] = await Promise.all([
    loadSummaryMaps<AccountBook>(db, fyId, userId, "accounts"),
    loadSummaryMaps<LedgerBook>(db, fyId, userId, "ledgers"),
    loadSummaryMaps<Group>(db, fyId, userId, "groups"),
  ]);

  const bookIds = [...header.accountsIds, ...header.ledgersIds];
  const entries: Record<string, BookEntry[]> = {};
  await Promise.all(
    bookIds.map(async (id) => {
      const snap = await getDoc(doc(yearCollection(db, fyId, "entries"), id));
      if (!snap.exists()) {
        entries[id] = [];
        return;
      }
      const row = snap.data() as { userId?: string; transactions?: BookEntry[] };
      entries[id] = docOwnedByUser(row.userId, userId) ? row.transactions || [] : [];
    })
  );

  const voucherSnap = await getDocs(
    query(yearCollection(db, fyId, "vouchers"), where("userId", "==", userId))
  );
  const vouchersById = new Map<string, Voucher>();
  voucherSnap.docs.forEach((row) => {
    const { userId: _userId, fyId: _fyId, ...voucher } = row.data() as Voucher & {
      userId?: string;
      fyId?: string;
    };
    vouchersById.set(row.id, voucher as Voucher);
  });

  const accounts = header.accountsIds
    .map((id) => {
      const summary = accountsMap[id];
      if (!summary) {
        return null;
      }
      return {
        ...normalizeAccount(summary),
        transactions: entries[id] || [],
      } as AccountBook;
    })
    .filter((row): row is AccountBook => !!row);

  const ledgers = header.ledgersIds
    .map((id) => {
      const summary = ledgersMap[id];
      if (!summary) {
        return null;
      }
      return {
        ...normalizeLedger(summary),
        transactions: entries[id] || [],
      } as LedgerBook;
    })
    .filter((row): row is LedgerBook => !!row);

  const groups = header.groupIds
    .map((id) => groupsMap[id])
    .filter((row): row is Group => !!row);

  const transactions = header.transactionIds
    .map((id) => vouchersById.get(id))
    .filter((row): row is Voucher => !!row);

  return {
    ...header,
    accounts,
    accountsIds: accounts.map((row) => row.id),
    ledgers,
    ledgersIds: ledgers.map((row) => row.id),
    groups,
    groupIds: groups.map((row) => row.id),
    transactions,
    transactionIds: transactions.map((row) => row.id),
  } as FY;
}
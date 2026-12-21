"use client";

import { fireDate } from "@/schema-utils";
import { doc, getDoc } from "firebase/firestore";
import { useFirestore } from "reactfire";
import { useCurrentUserStrict } from "../auth/_context";
import type { FYLink } from "../company-fy-link/_schema";
import type { Group } from "../group/_schema";
import type { LedgerBook } from "../ledger/_schema";
import { docOwnedByUser } from "../ownership";
import type { BookEntry } from "../voucher/_schema";
import { yearCollection } from "../year/io";
import { loadSummaryMaps, readSplitHeader, readYearForBackup } from "../year/migrate";
import type { InsightBook } from "./monthly";

type BookLike = { id: string; name: string; group: string; transactions?: unknown[] };

export function toInsightBooks(books: BookLike[], groups: { id: string; name: string }[]): InsightBook[] {
  const names = new Map(groups.map((group) => [group.id, group.name]));
  return books.map((book) => ({
    id: book.id,
    name: book.name,
    group: names.get(book.group) ?? "",
    transactions: (book.transactions ?? []) as BookEntry[],
  }));
}

/** The year that ended just before this one. */
export function previousYearOf(links: FYLink[], fyStart: Date): FYLink | null {
  const start = fireDate(fyStart).getTime();
  return (
    links
      .filter((link) => fireDate(link.fyEnd).getTime() < start)
      .sort((a, b) => fireDate(b.fyEnd).getTime() - fireDate(a.fyEnd).getTime())[0] ?? null
  );
}

/** Read another year's ledgers with their entries: two reads per ledger, nothing written. */
export function useLoadYearLedgers() {
  const db = useFirestore();
  const user = useCurrentUserStrict();

  return async (fyId: string): Promise<InsightBook[]> => {
    if (!(await readSplitHeader(db, fyId, user.id))) {
      const old = await readYearForBackup(db, fyId, user.id);
      if (!old) {
        throw new Error("Year not found");
      }
      return toInsightBooks(old.ledgers, old.groups);
    }
    const [ledgers, groups] = await Promise.all([
      loadSummaryMaps<LedgerBook>(db, fyId, user.id, "ledgers"),
      loadSummaryMaps<Group>(db, fyId, user.id, "groups"),
    ]);
    const books = await Promise.all(
      Object.values(ledgers).map(async (ledger) => {
        const snap = await getDoc(doc(yearCollection(db, fyId, "entries"), ledger.id));
        const row = snap.data() as { userId?: string; transactions?: BookEntry[] } | undefined;
        return {
          ...ledger,
          transactions: row && docOwnedByUser(row.userId, user.id) ? row.transactions ?? [] : [],
        };
      })
    );
    return toInsightBooks(books, Object.values(groups));
  };
}

/** Closing balance of each account of another year: one read per account, nothing written. */
export function useLoadYearAccountBalances() {
  const db = useFirestore();
  const user = useCurrentUserStrict();

  return async (fyId: string): Promise<Map<string, number>> => {
    if (!(await readSplitHeader(db, fyId, user.id))) {
      const old = await readYearForBackup(db, fyId, user.id);
      if (!old) {
        throw new Error("Year not found");
      }
      return new Map(old.accounts.map((account) => [account.id, account.balance]));
    }
    const accounts = await loadSummaryMaps<{ id: string; balance: number }>(db, fyId, user.id, "accounts");
    return new Map(Object.values(accounts).map((account) => [account.id, account.balance]));
  };
}

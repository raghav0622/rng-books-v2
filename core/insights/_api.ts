"use client";

import { fireDate } from "@/schema-utils";
import { useFirestore } from "@/core/firebase";
import { useCurrentUserStrict } from "../auth/_context";
import type { FYLink } from "../company-fy-link/_schema";
import type { Group } from "../group/_schema";
import type { LedgerBook } from "../ledger/_schema";
import type { BookEntry } from "../voucher/_schema";
import { readEntries, unreadable } from "../year/readEntries";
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
    const { found, unread } = await readEntries(db, fyId, user.id, Object.values(ledgers));
    if (unread.length) throw unreadable();
    const books = Object.values(ledgers).map((ledger) => ({ ...ledger, transactions: found.get(ledger.id)?.rows ?? [] }));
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

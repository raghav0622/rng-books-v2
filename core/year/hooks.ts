"use client";

import { useEffect, useState } from "react";
import { AccountBook } from "../account/_schema";
import { Group } from "../group/_schema";
import { LedgerBook } from "../ledger/_schema";
import { Voucher } from "../voucher/_schema";
import { useYearContext } from "./context";

export function useAccountsWatch() {
  const { fy } = useYearContext();
  return {
    accounts: fy?.accounts ?? [],
    accountsIds: fy?.accountsIds ?? [],
  };
}

export function useLedgersWatch() {
  const { fy } = useYearContext();
  return {
    ledgers: fy?.ledgers ?? [],
    ledgersIds: fy?.ledgersIds ?? [],
  };
}

export function useGroupsWatch() {
  const { fy } = useYearContext();
  return {
    groups: fy?.groups ?? [],
    groupIds: fy?.groupIds ?? [],
  };
}

export function useVouchersWatch() {
  const { fy } = useYearContext();
  return {
    transactions: fy?.transactions ?? [],
    transactionIds: fy?.transactionIds ?? [],
  };
}

export function useAccountGroupsList() {
  const { groups } = useGroupsWatch();
  return groups.filter((group) => group.type === "Account");
}

export function useNewGroupGroupOptions() {
  const { groups } = useGroupsWatch();
  return groups.filter((group) => group.type === "Ledger") as Group[];
}

export function useBookEntries(bookId: string) {
  const ctx = useYearContext();
  const { ensureBookEntries, hasEntries } = ctx;
  const [loading, setLoading] = useState(() => !hasEntries(bookId));

  // Depend on the stable loader, not on ctx: loading entries replaces the
  // year data, which makes a new ctx and would start the load again forever.
  useEffect(() => {
    let cancelled = false;
    if (!hasEntries(bookId)) setLoading(true);
    ensureBookEntries(bookId).finally(() => {
      if (!cancelled) {
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [bookId, ensureBookEntries, hasEntries]);

  const fy = ctx.fy;
  const account = fy?.accounts.find((row) => row.id === bookId);
  const ledger = fy?.ledgers.find((row) => row.id === bookId);
  const book = account || ledger;

  return { book, account, ledger, loading: loading || ctx.status !== "ready", fy };
}

/** Load the year's vouchers once; for pages that list or edit entries. False while they are being read. */
export function useYearVouchers() {
  const { requestVouchers, vouchersReady } = useYearContext();
  useEffect(() => {
    requestVouchers();
  }, [requestVouchers]);
  return vouchersReady;
}

export function useAccountBookEntries(bookId: string) {
  const data = useBookEntries(bookId);
  return {
    ...data,
    book: data.account,
  };
}

export function useLedgerBookEntries(bookId: string) {
  const data = useBookEntries(bookId);
  return {
    ...data,
    book: data.ledger,
  };
}
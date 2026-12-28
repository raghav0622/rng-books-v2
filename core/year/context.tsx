"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useFirestore } from "@/core/firebase";
import { useCurrentUserStrict } from "../auth/_context";
import { useSignIn } from "../auth/signIn";
import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";
import { Voucher } from "../voucher/_schema";
import type { YearDraft } from "./draft";
import type { YearMutatePreload } from "./mutate-preload";
import type { NotSaved } from "./session";
import { openYear } from "./sessions";
import { YearStatus } from "./types";

type YearContextValue = {
  status: YearStatus;
  fy: (FY & { company: Company }) | null;
  company: Company | null;
  getVoucher: (id: string) => Voucher | undefined;
  /** Settles when the change is on the screen and on this device; if the server refuses it later it is taken back and a note says so. */
  mutate: (fn: (draft: YearDraft) => void | Promise<void>, preload?: YearMutatePreload) => Promise<void>;
  /** Whether the latest change reached the server, or, when that cannot be reached, is safe on this device. */
  whenSaved: () => Promise<boolean>;
  /** Whether the latest change reached the server; without a connection this waits for it. */
  whenSent: () => Promise<boolean>;
  /** Whether this book's entries are here already. */
  hasEntries: (bookId: string) => boolean;
  /** Every book's entries are here. */
  entriesReady: boolean;
  /** Every entry of the year is here. */
  vouchersReady: boolean;
  ensureBookEntries: (bookId: string) => Promise<void>;
  /** Every book's entry lines, without the entries that are in no book. */
  ensureAllEntries: () => Promise<void>;
  /** Every entry of the year. */
  ensureVouchers: () => Promise<void>;
  /** Ask for every entry of the year, and again when another device changed it. */
  requestVouchers: () => void;
  /** One entry's own document, which has its edit history. */
  ensureVoucher: (id: string) => Promise<void>;
  /** Every entry with its own document: one read each. */
  ensureFullYear: () => Promise<void>;
  /** Entries gone from a book though their own document is there. Reads every entry; for the button only. */
  findLost: () => Promise<Voucher[]>;
  /** Entries made on this device that could not go into the year. */
  notSaved: () => Promise<NotSaved[]>;
  forgetNotSaved: (ids: string[]) => Promise<unknown>;
  snapshotFy: () => (FY & { company: Company }) | null;
};

export const YearContext = createContext<YearContextValue | undefined>(undefined);

/** Gives the pages the open year. The year itself lives in its session, which goes on when the page is left. */
export function YearProvider({ fyId, children }: { fyId: string; children: React.ReactNode }) {
  const db = useFirestore();
  const { id: userId } = useCurrentUserStrict();
  const { confirmed } = useSignIn();
  const year = useMemo(() => openYear(userId, fyId, db), [db, fyId, userId]);
  const { status, data } = useSyncExternalStore(year.subscribe, year.getState, year.getState);
  const [wanted, setWanted] = useState(false);
  const requestVouchers = useCallback(() => setWanted(true), []);
  const vouchersReady = !!data.transactionsLoaded || data.header.transactionIds.length === 0;

  useEffect(() => {
    if (confirmed) year.connect();
  }, [confirmed, year]);
  useEffect(() => {
    if (status === "ready" && wanted && !vouchersReady) void year.ensureVouchers().catch(() => undefined);
  }, [status, vouchersReady, wanted, year]);

  const value = useMemo(
    (): YearContextValue => ({
      status,
      fy: year.fy(),
      company: data.company?.id ? data.company : null,
      getVoucher: year.getVoucher,
      mutate: year.mutate,
      whenSaved: year.whenSaved,
      whenSent: year.whenSent,
      hasEntries: year.hasEntries,
      entriesReady: [...data.header.accountsIds, ...data.header.ledgersIds].every(year.hasEntries),
      vouchersReady,
      ensureBookEntries: year.ensureBookEntries,
      ensureAllEntries: year.ensureAllEntries,
      ensureVouchers: year.ensureVouchers,
      requestVouchers,
      ensureVoucher: year.ensureVoucher,
      ensureFullYear: year.ensureFullYear,
      findLost: year.findLost,
      notSaved: year.notSaved,
      forgetNotSaved: year.forgetNotSaved,
      snapshotFy: year.fy,
    }),
    [data, requestVouchers, status, vouchersReady, year]
  );

  return <YearContext.Provider value={value}>{children}</YearContext.Provider>;
}

export function useYearContext() {
  const value = useContext(YearContext);
  if (!value) {
    throw new Error("YearProvider is required");
  }
  return value;
}

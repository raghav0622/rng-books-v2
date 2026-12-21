"use client";

import { fireDate } from "@/schema-utils";
import { doc, getDoc, onSnapshot, query, where } from "firebase/firestore";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useFirestore } from "reactfire";
import { AccountBook } from "../account/_schema";
import { useCurrentUserStrict } from "../auth";
import {
  assertDocOwnedByUser,
  assertRevision,
  docOwnedByUser,
  readRevision,
} from "../ownership";
import { normalizeCapitalCarryFoward } from "./capital-header";
import type { YearMutatePreload } from "./mutate-preload";
import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";
import { Group } from "../group/_schema";
import { LedgerBook } from "../ledger/_schema";
import { Voucher } from "../voucher/_schema";
import { YearDraft, cloneYearData } from "./draft";
import { commitOps, queueOps, yearCollection } from "./io";
import {
  ensureSplitYear,
  loadSummaryMaps,
  summaryMapFromDocs,
  readSplitHeader,
} from "./migrate";
import { YearData, YearStatus } from "./types";
import { assembleYear } from "./watch";

type YearContextValue = {
  status: YearStatus;
  fy: (FY & { company: Company }) | null;
  company: Company | null;
  getVoucher: (id: string) => Voucher | undefined;
  mutate: (
    fn: (draft: YearDraft) => void | Promise<void>,
    preload?: YearMutatePreload
  ) => Promise<void>;
  ensureBookEntries: (bookId: string) => Promise<void>;
  ensureVouchers: () => Promise<void>;
  ensureFullYear: () => Promise<void>;
  /** Every book's entry lines (one read per book, once), without the vouchers. */
  ensureAllEntries: () => Promise<void>;
  /** Ask for the year's vouchers. They are read once, only by pages that list or edit entries. */
  requestVouchers: () => void;
  snapshotFy: () => (FY & { company: Company }) | null;
};

const YearContext = createContext<YearContextValue | undefined>(undefined);

function emptyYear(): YearData {
  return {
    header: {
      id: "",
      companyId: "",
      userId: "",
      name: "",
      fyStart: new Date(),
      fyEnd: new Date(),
      capitalBackForward: 0,
      capitalCarryFoward: 0,
      accountsIds: [],
      ledgersIds: [],
      groupIds: [],
      transactionIds: [],
      storage: "split",
    },
    company: {
      id: "",
      name: "",
      panCard: "",
      userId: "",
      fy: [],
    },
    accounts: {},
    ledgers: {},
    groups: {},
    vouchers: {},
    entries: {},
    entriesLoaded: {},
    vouchersLoaded: false,
  };
}

export function YearProvider({
  fyId,
  children,
}: {
  fyId: string;
  children: React.ReactNode;
}) {
  const db = useFirestore();
  const user = useCurrentUserStrict();
  const [status, setStatus] = useState<YearStatus>("loading");
  const [data, setData] = useState<YearData>(emptyYear);
  // Vouchers are one document each: read them only when a page needs them.
  const [vouchersWanted, setVouchersWanted] = useState(false);
  const requestVouchers = useCallback(() => setVouchersWanted(true), []);
  const dataRef = useRef(data);
  dataRef.current = data;
  const mutateLock = useRef<Promise<void>>(Promise.resolve());
  const mutatingCount = useRef(0);

  const applyData = useCallback((next: YearData) => {
    dataRef.current = next;
    setData(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    applyData(emptyYear());

    // The listeners below deliver the books and groups; their first snapshot
    // also feeds the first render, so nothing is read twice.
    const firstSnapshot = <T,>() => {
      let resolve!: (value: T) => void;
      let reject!: (error: unknown) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      // Errors surface through boot(); never as an unhandled rejection.
      promise.catch(() => undefined);
      return { promise, resolve, reject, done: false };
    };
    const firstAccounts = firstSnapshot<Record<string, AccountBook>>();
    const firstLedgers = firstSnapshot<Record<string, LedgerBook>>();
    const firstGroups = firstSnapshot<Record<string, Group>>();

    const boot = async () => {
      // Split years (all current ones) need one header read; only old years migrate first.
      let header = await readSplitHeader(db, fyId, user.id);
      let justMigrated = false;
      if (!header) {
        justMigrated = true;
        const migrated = await ensureSplitYear(db, fyId, user.id);
        if (cancelled) {
          return;
        }
        if (!migrated) {
          setStatus("missing");
          return;
        }
        header = await readSplitHeader(db, fyId, user.id);
      }
      if (cancelled || !header) {
        setStatus("missing");
        return;
      }
      const companySnap = await getDoc(doc(db, "company", header.companyId));
      if (cancelled || !companySnap.exists()) {
        setStatus("missing");
        return;
      }
      const company = companySnap.data() as Company;
      if (!docOwnedByUser(company.userId, user.id)) {
        setStatus("missing");
        return;
      }

      // A year migrated just now was empty when the listeners started: read it fresh.
      const [accounts, ledgers, groups] = await Promise.all(
        justMigrated
          ? [
              loadSummaryMaps<AccountBook>(db, fyId, user.id, "accounts"),
              loadSummaryMaps<LedgerBook>(db, fyId, user.id, "ledgers"),
              loadSummaryMaps<Group>(db, fyId, user.id, "groups"),
            ]
          : [firstAccounts.promise, firstLedgers.promise, firstGroups.promise]
      );

      if (cancelled) {
        return;
      }

      applyData({
        header,
        company,
        accounts,
        ledgers,
        groups,
        vouchers: {},
        entries: {},
        entriesLoaded: {},
        vouchersLoaded: false,
      });
      setStatus("ready");
    };

    boot().catch(() => {
      if (!cancelled) {
        setStatus("error");
      }
    });

    const stopHeader = onSnapshot(doc(db, "fy", fyId), (snap) => {
      if (cancelled || !snap.exists()) {
        return;
      }
      const row = snap.data() as Record<string, unknown>;
      if (!docOwnedByUser(row.userId as string | undefined, user.id) || row.storage !== "split") {
        return;
      }
      const current = dataRef.current;
      applyData({
        ...current,
        header: {
          ...current.header,
          id: snap.id,
          companyId: String(row.companyId),
          userId: String(row.userId),
          name: String(row.name),
          fyStart: fireDate(row.fyStart as Date),
          fyEnd: fireDate(row.fyEnd as Date),
          locked: Boolean(row.locked),
          capitalBackForward: Number(row.capitalBackForward || 0),
          capitalCarryFoward: normalizeCapitalCarryFoward(row),
          accountsIds: (row.accountsIds as string[]) || [],
          ledgersIds: (row.ledgersIds as string[]) || [],
          groupIds: (row.groupIds as string[]) || [],
          transactionIds: (row.transactionIds as string[]) || [],
          storage: "split",
          revision: readRevision(row.revision),
        },
      });
    });

    const stopAccounts = onSnapshot(
      query(yearCollection(db, fyId, "accounts"), where("userId", "==", user.id)),
      (snap) => {
        if (!firstAccounts.done) {
          firstAccounts.done = true;
          firstAccounts.resolve(summaryMapFromDocs<AccountBook>(snap.docs));
          return;
        }
        if (cancelled || mutatingCount.current > 0) {
          return;
        }
        const current = cloneYearData(dataRef.current);
        const next: Record<string, AccountBook> = {};
        snap.docs.forEach((row) => {
          const { userId: _userId, fyId: _fyId, ...rest } = row.data() as AccountBook & {
            userId?: string;
            fyId?: string;
          };
          next[row.id] = { ...rest, transactions: [] };
        });
        current.accounts = next;
        applyData(current);
      },
      (error) => firstAccounts.reject(error)
    );

    const stopLedgers = onSnapshot(
      query(yearCollection(db, fyId, "ledgers"), where("userId", "==", user.id)),
      (snap) => {
        if (!firstLedgers.done) {
          firstLedgers.done = true;
          firstLedgers.resolve(summaryMapFromDocs<LedgerBook>(snap.docs));
          return;
        }
        if (cancelled || mutatingCount.current > 0) {
          return;
        }
        const current = cloneYearData(dataRef.current);
        const next: Record<string, LedgerBook> = {};
        snap.docs.forEach((row) => {
          const { userId: _userId, fyId: _fyId, ...rest } = row.data() as LedgerBook & {
            userId?: string;
            fyId?: string;
          };
          next[row.id] = { ...rest, transactions: [] };
        });
        current.ledgers = next;
        applyData(current);
      },
      (error) => firstLedgers.reject(error)
    );

    const stopGroups = onSnapshot(
      query(yearCollection(db, fyId, "groups"), where("userId", "==", user.id)),
      (snap) => {
        if (!firstGroups.done) {
          firstGroups.done = true;
          firstGroups.resolve(summaryMapFromDocs<Group>(snap.docs));
          return;
        }
        if (cancelled || mutatingCount.current > 0) {
          return;
        }
        const current = cloneYearData(dataRef.current);
        const next: Record<string, Group> = {};
        snap.docs.forEach((row) => {
          const { userId: _userId, fyId: _fyId, watch, ...rest } = row.data() as Group & {
            userId?: string;
            fyId?: string;
          };
          void watch;
          next[row.id] = { ...rest, watch: [] };
        });
        current.groups = next;
        applyData(current);
      },
      (error) => firstGroups.reject(error)
    );

    return () => {
      cancelled = true;
      stopHeader();
      stopAccounts();
      stopLedgers();
      stopGroups();
    };
  }, [applyData, db, fyId, user.id]);

  useEffect(() => {
    if (!data.company?.id) {
      return;
    }
    const stop = onSnapshot(doc(db, "company", data.company.id), (snap) => {
      if (!snap.exists()) {
        return;
      }
      const company = snap.data() as Company;
      if (!docOwnedByUser(company.userId, user.id)) {
        return;
      }
      applyData({ ...dataRef.current, company });
    });
    return () => stop();
  }, [applyData, data.company?.id, db, user.id]);

  const mutate = useCallback(
    async (
      fn: (draft: YearDraft) => void | Promise<void>,
      preload?: YearMutatePreload
    ) => {
      const run = async () => {
        mutatingCount.current += 1;
        try {
          assertDocOwnedByUser(dataRef.current.header.userId, user.id);
          const baseRevision = dataRef.current.header.revision ?? 0;
          const fyId = dataRef.current.header.id;
          const draft = new YearDraft(cloneYearData(dataRef.current), db);
          if (preload?.fullYear) {
            await draft.ensureAllEntries();
            await draft.ensureVouchers();
          } else {
            if (preload?.books?.length) {
              await draft.ensureEntries(preload.books);
            }
            if (preload?.vouchers) {
              await draft.ensureVouchers();
            }
          }
          await fn(draft);
          if (!draft.isDirty()) {
            return;
          }
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            // No connection: keep the change on this device and show it now;
            // Firestore sends it when the connection is back.
            draft.applyRevisionForCommit(baseRevision + 1);
            void queueOps(db, draft.operations()).catch(() =>
              window.dispatchEvent(new Event("rng:offline-save-failed"))
            );
            applyData(draft.data);
            return;
          }
          const remote = await readSplitHeader(db, fyId, user.id);
          assertRevision(baseRevision, remote?.revision);
          draft.applyRevisionForCommit(baseRevision + 1);
          const ops = draft.operations();
          await commitOps(db, ops);
          applyData(draft.data);
        } finally {
          mutatingCount.current -= 1;
        }
      };
      mutateLock.current = mutateLock.current.then(run, run);
      await mutateLock.current;
    },
    [applyData, db, user.id]
  );

  const ensureBookEntries = useCallback(
    async (bookId: string) => {
      const draft = new YearDraft(cloneYearData(dataRef.current), db);
      await draft.ensureEntries([bookId]);
      applyData(draft.data);
    },
    [applyData, db]
  );

  const ensureVouchers = useCallback(async () => {
    const draft = new YearDraft(cloneYearData(dataRef.current), db);
    await draft.ensureVouchers();
    applyData(draft.data);
  }, [applyData, db]);

  const snapshotFy = useCallback(() => {
    const current = dataRef.current;
    if (!current.company?.id || status !== "ready") {
      return null;
    }
    return assembleYear(current);
  }, [status]);

  const getVoucher = useCallback((id: string) => {
    const draft = new YearDraft(cloneYearData(dataRef.current), db);
    return draft.getVoucher(id);
  }, [db]);

  const ensureFullYear = useCallback(async () => {
    const draft = new YearDraft(cloneYearData(dataRef.current), db);
    await draft.ensureAllEntries();
    await draft.ensureVouchers();
    applyData(draft.data);
  }, [applyData, db]);

  const ensureAllEntries = useCallback(async () => {
    const { header, entriesLoaded } = dataRef.current;
    if ([...header.accountsIds, ...header.ledgersIds].every((id) => entriesLoaded[id])) {
      return;
    }
    const draft = new YearDraft(cloneYearData(dataRef.current), db);
    await draft.ensureAllEntries();
    applyData(draft.data);
  }, [applyData, db]);

  useEffect(() => {
    if (status !== "ready") {
      return;
    }
    if (
      vouchersWanted &&
      data.header.transactionIds.length > 0 &&
      !data.vouchersLoaded
    ) {
      void ensureVouchers();
    }
  }, [
    data.header.transactionIds.length,
    data.vouchersLoaded,
    ensureVouchers,
    status,
    vouchersWanted,
  ]);

  const fy = useMemo(() => {
    if (status !== "ready" || !data.company?.id) {
      return null;
    }
    return assembleYear(data);
  }, [data, status]);

  const value = useMemo(
    () => ({
      status,
      fy,
      company: data.company?.id ? data.company : null,
      getVoucher,
      mutate,
      ensureBookEntries,
      ensureVouchers,
      ensureFullYear,
      ensureAllEntries,
      requestVouchers,
      snapshotFy,
    }),
    [
      data.company,
      ensureAllEntries,
      ensureBookEntries,
      ensureFullYear,
      ensureVouchers,
      fy,
      getVoucher,
      mutate,
      requestVouchers,
      snapshotFy,
      status,
    ]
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
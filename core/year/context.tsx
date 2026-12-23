"use client";

import { readCheckNotes } from "../insights/checkNotes";
import { setBusyCheck } from "../navigation/freshVersion";
import { noteWorkToday } from "../pwa/notify";
import { APIError } from "@/rng-resource";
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
import { queueOps, untilSentOrOffline, yearCollection } from "./io";
import { mergeLoaded } from "./mergeLoaded";
import { SaveQueue, reportSaveFailed } from "./saveQueue";
import {
  ensureSplitYear,
  loadSummaryMaps,
  summaryMapFromDocs,
  readDeletedEntries,
  readSplitHeader,
} from "./migrate";
import { YearData, YearStatus } from "./types";
import { assembleYear } from "./watch";

type YearContextValue = {
  status: YearStatus;
  fy: (FY & { company: Company }) | null;
  company: Company | null;
  getVoucher: (id: string) => Voucher | undefined;
  /** Settles when the change is on screen; if sending fails later it is taken back and a note says so. */
  mutate: (
    fn: (draft: YearDraft) => void | Promise<void>,
    preload?: YearMutatePreload
  ) => Promise<void>;
  /** Whether the latest change reached the server (or, offline, this device). */
  whenSaved: () => Promise<boolean>;
  /** False while the vouchers asked for are still being read. */
  vouchersReady: boolean;
  ensureBookEntries: (bookId: string) => Promise<void>;
  ensureVouchers: () => Promise<void>;
  /** One entry's own document, which has its edit history. */
  ensureVoucher: (id: string) => Promise<void>;
  /** Entries gone from a book though their own document is there. Reads every entry; for the button only. */
  findLost: () => Promise<Voucher[]>;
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
  const [saves] = useState(() => new SaveQueue(reportSaveFailed));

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

    // News that comes while a change is being sent waits until it is; dropped,
    // this window would go on with old books.
    const whenIdle = (apply: () => void) => {
      if (cancelled) return;
      if (saves.pending > 0) void saves.whenSaved().then(() => whenIdle(apply));
      else apply();
    };
    // Entries changed in another window or device: read those books again, or
    // the next save here would write the old lines over the new ones.
    const refreshChanged = () => {
      const draft = new YearDraft(cloneYearData(dataRef.current), db);
      const changed = Object.keys(draft.data.entriesLoaded).filter(
        (id) => (draft.data.accounts[id] || draft.data.ledgers[id]) && !draft.entriesFresh(id)
      );
      if (!changed.length) return;
      void draft.ensureEntries(changed).then(
        () => !cancelled && applyData(mergeLoaded(dataRef.current, draft.data)),
        () => undefined
      );
    };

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
          checkNotes: readCheckNotes(row.checkNotes),
          deletedEntries: readDeletedEntries(row.deletedEntries),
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
        whenIdle(() => {
          applyData({ ...dataRef.current, accounts: summaryMapFromDocs<AccountBook>(snap.docs) });
          refreshChanged();
        });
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
        whenIdle(() => {
          applyData({ ...dataRef.current, ledgers: summaryMapFromDocs<LedgerBook>(snap.docs) });
          refreshChanged();
        });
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
        whenIdle(() => {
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
        });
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
  }, [applyData, db, fyId, saves, user.id]);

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

  /** Puts what a draft has read into the year as it is now. */
  const applyLoaded = useCallback(
    (draft: YearDraft) => applyData(mergeLoaded(dataRef.current, draft.data)),
    [applyData]
  );

  const mutate = useCallback(
    (fn: (draft: YearDraft) => void | Promise<void>, preload?: YearMutatePreload) =>
      saves.add(async (shown) => {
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
            await draft.ensureTransactions();
          }
        }
        await fn(draft);
        if (!draft.isDirty()) {
          return;
        }

        // On screen first; the check and the sending go on behind it.
        const before = dataRef.current;
        draft.applyRevisionForCommit(baseRevision + 1);
        const ops = draft.operations();
        const next = mergeLoaded(draft.data, before);
        applyData(next);
        shown();
        noteWorkToday();

        const offlineNow = () => typeof navigator !== "undefined" && !navigator.onLine;
        // No connection: the change stays on this device and Firestore sends
        // it when the connection is back.
        const keepForLater = (sent: Promise<void>) =>
          void sent.catch(() => window.dispatchEvent(new Event("rng:offline-save-failed")));
        if (offlineNow()) {
          keepForLater(queueOps(db, ops));
          return;
        }
        try {
          const remote = await readSplitHeader(db, fyId, user.id);
          assertRevision(baseRevision, remote?.revision);
          const sent = queueOps(db, ops);
          const wentOffline = await untilSentOrOffline(sent);
          if (wentOffline) keepForLater(sent);
        } catch (error) {
          if (offlineNow() && !(error instanceof APIError)) {
            keepForLater(queueOps(db, ops));
            return;
          }
          // Take the change off the screen again. A newer header from the
          // server (another window saved) stays.
          const now = dataRef.current;
          applyData({
            ...before,
            company: now.company,
            header: now.header === next.header ? before.header : now.header,
          });
          // Books and vouchers read since then are read again.
          const again = new YearDraft(cloneYearData(dataRef.current), db);
          const lost = Object.keys(now.entriesLoaded).filter((id) => !before.entriesLoaded[id]);
          void Promise.all([
            again.ensureEntries(lost),
            now.vouchersLoaded ? again.ensureVouchers() : undefined,
          ]).then(() => applyLoaded(again), () => undefined);
          throw error;
        }
      }),
    [applyData, applyLoaded, db, saves, user.id]
  );

  // Closing the tab in the moment before a change is sent would lose it.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (saves.pending > 0) event.preventDefault();
    };
    setBusyCheck(() => saves.pending > 0);
    window.addEventListener("beforeunload", warn);
    return () => {
      setBusyCheck(() => false);
      window.removeEventListener("beforeunload", warn);
    };
  }, [saves]);

  const whenSaved = useCallback(() => saves.whenSaved(), [saves]);

  const ensureBookEntries = useCallback(
    async (bookId: string) => {
      const draft = new YearDraft(cloneYearData(dataRef.current), db);
      await draft.ensureEntries([bookId]);
      applyLoaded(draft);
    },
    [applyLoaded, db]
  );

  const ensureVouchers = useCallback(async () => {
    const draft = new YearDraft(cloneYearData(dataRef.current), db);
    // What could be read shows even when the rest could not.
    await draft.ensureTransactions().finally(() => applyLoaded(draft));
  }, [applyLoaded, db]);

  const ensureVoucher = useCallback(
    async (id: string) => {
      const draft = new YearDraft(cloneYearData(dataRef.current), db);
      await draft.ensureVoucher(id);
      applyLoaded(draft);
    },
    [applyLoaded, db]
  );

  const findLost = useCallback(async () => {
    const draft = new YearDraft(cloneYearData(dataRef.current), db);
    // Looked up afresh: what is on the screen may be what lost them.
    draft.data.entriesLoaded = {};
    draft.data.vouchersLoaded = false;
    await draft.ensureAllEntries();
    await draft.ensureVouchers();
    return draft.lostEntries();
  }, [db]);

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
    applyLoaded(draft);
  }, [applyLoaded, db]);

  const ensureAllEntries = useCallback(async () => {
    const { header } = dataRef.current;
    const now = new YearDraft(dataRef.current, db);
    if ([...header.accountsIds, ...header.ledgersIds].every((id) => now.entriesFresh(id))) {
      return;
    }
    const draft = new YearDraft(cloneYearData(dataRef.current), db);
    await draft.ensureAllEntries();
    applyLoaded(draft);
  }, [applyLoaded, db]);

  useEffect(() => {
    if (status !== "ready") {
      return;
    }
    if (
      vouchersWanted &&
      data.header.transactionIds.length > 0 &&
      !data.transactionsLoaded
    ) {
      void ensureVouchers().catch(() => undefined);
    }
  }, [
    data.header.transactionIds.length,
    data.transactionsLoaded,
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

  const vouchersReady = !!data.transactionsLoaded || data.header.transactionIds.length === 0;

  const value = useMemo(
    () => ({
      status,
      fy,
      company: data.company?.id ? data.company : null,
      getVoucher,
      mutate,
      whenSaved,
      vouchersReady,
      ensureBookEntries,
      ensureVouchers,
      ensureVoucher,
      findLost,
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
      ensureVoucher,
      findLost,
      fy,
      getVoucher,
      mutate,
      requestVouchers,
      snapshotFy,
      status,
      vouchersReady,
      whenSaved,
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
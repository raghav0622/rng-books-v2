"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useFirestore } from "@/core/firebase";
import { useCurrentUserStrict } from "../auth/_context";
import { useSignIn } from "../auth/signIn";
import type { SimpleVoucher, Twin } from "../voucher/_schema";
import { openYear } from "./sessions";

const quiet = () => () => undefined;

/** A year of another company, open beside the one on the screen. */
export function useOtherYear(yearId: string | null | undefined) {
  const db = useFirestore();
  const { id: userId } = useCurrentUserStrict();
  const { confirmed } = useSignIn();
  const year = useMemo(() => (yearId ? openYear(userId, yearId, db) : null), [db, userId, yearId]);
  const read = () => year?.getState() ?? null;
  const state = useSyncExternalStore(year?.subscribe ?? quiet, read, read);
  useEffect(() => {
    if (confirmed) year?.connect();
  }, [confirmed, year]);
  return { year, state, status: state?.status ?? null, fy: year?.fy() ?? null };
}

/** The entry of the same payment in another company's books. `gone`: it was deleted there, or its year was. */
export function useTwinEntry(twin: Twin | null | undefined) {
  const other = useOtherYear(twin?.year);
  const { year, state, status } = other;
  const [asked, setAsked] = useState<string | null>(null);
  const ready = !!twin && !!year && status === "ready";
  const listed = ready && !!state?.data.header.transactionIds.includes(twin.id);
  const entry = listed ? (year.getVoucher(twin.id) as SimpleVoucher | undefined) : undefined;
  const missing = listed && !entry && asked !== twin.id ? twin.id : null;
  useEffect(() => {
    if (!missing) return;
    let here = true;
    // Its books were not read on this device yet: one entry is enough.
    void year!.ensureVoucher(missing).catch(() => undefined).then(() => here && setAsked(missing));
    return () => {
      here = false;
    };
  }, [missing, year]);
  return { ...other, entry, gone: status === "missing" || (ready && !listed) };
}

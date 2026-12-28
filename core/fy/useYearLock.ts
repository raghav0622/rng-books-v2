"use client";

import { APIError } from "@/rng-resource";
import { doc, getDoc, writeBatch } from "firebase/firestore";
import { useFirestore } from "@/core/firebase";
import { useCurrentUserStrict } from "../auth";
import type { Company } from "../company/_schema";
import { assertDocOwnedByUser } from "../ownership";
import { needAllSent, refreshYear } from "../year/sessions";
import { withYearLock } from "./yearLock";

/** Lock or unlock a year, on the year and in the company's list together. */
export function useYearLock() {
  const db = useFirestore();
  const { id: userId } = useCurrentUserStrict();
  return async (companyId: string, yearId: string, locked: boolean) => {
    // A locked year takes no entries, also none that were made before.
    if (locked) await needAllSent(userId, db);
    const companyRef = doc(db, "company", companyId);
    const snap = await getDoc(companyRef);
    if (!snap.exists() || snap.metadata.fromCache) throw new APIError("The company could not be read. Check the connection and try again.");
    const company = snap.data() as Company;
    assertDocOwnedByUser(company.userId, userId);
    const batch = writeBatch(db);
    batch.update(companyRef, { fy: withYearLock(company.fy ?? [], yearId, locked) });
    batch.update(doc(db, "fy", yearId), { locked });
    await batch.commit();
    void refreshYear(userId, yearId, db);
  };
}

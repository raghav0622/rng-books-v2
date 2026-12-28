"use client";

import { APIError } from "@/rng-resource";
import { toFirestorePayload } from "@/schema-utils";
import { deleteDoc, getDoc, setDoc } from "firebase/firestore";
import { useCallback } from "react";
import { useFirestore } from "@/core/firebase";
import { v4 as uuidv4 } from "uuid";
import { useCurrentUserStrict } from "../auth";
import { Company, useCompanyList } from "../company";
import { FY } from "../fy/_schema";
import { assertDocOwnedByUser } from "../ownership";
import { useCompanyResource, useFYResource } from "../resources";
import { deleteYearData, syncFullYear } from "../year/io";
import { readSplitHeader, readYearForBackup } from "../year/migrate";
import { needAllSent } from "../year/sessions";
import { Backup, prepareRestore, serializeBackup } from "./format";

/** Read the whole company (every year) into one file. Only reads; nothing is changed. */
export const useCompanyBackup = () => {
  const db = useFirestore();
  const { getRef } = useCompanyResource();
  const { id: userId } = useCurrentUserStrict();

  return async (
    companyId: string,
    onProgress?: (label: string) => void
  ): Promise<{ text: string; company: Company; years: number }> => {
    // It is read from the server: what is only on this device would be missing.
    await needAllSent(userId, db);
    const snap = await getDoc(getRef(companyId));
    if (!snap.exists()) {
      throw new APIError("The company could not be read.");
    }
    const company = toFirestorePayload(snap.data()) as Company;
    assertDocOwnedByUser(company.userId, userId);
    const years: FY[] = [];
    for (const link of company.fy ?? []) {
      onProgress?.(`Reading FY ${link.name}`);
      const year = await readYearForBackup(db, link.id, userId);
      if (!year) {
        // A backup that silently misses a year is worse than none.
        throw new APIError(`FY ${link.name} could not be read, so no backup was made.`);
      }
      years.push(toFirestorePayload(year));
    }
    return { text: serializeBackup(company, years), company, years: years.length };
  };
};

/** Changes when anything in the company does: one read per year. Null when that cannot be told. */
export const useBooksMark = () => {
  const db = useFirestore();
  const { getRef } = useCompanyResource();
  const { id: userId } = useCurrentUserStrict();

  return useCallback(
    async (companyId: string): Promise<string | null> => {
      const snap = await getDoc(getRef(companyId));
      if (!snap.exists()) return null;
      const company = toFirestorePayload(snap.data()) as Company;
      const years = await Promise.all((company.fy ?? []).map((link) => readSplitHeader(db, link.id, userId)));
      if (years.some((year) => !year)) return null;
      return JSON.stringify([company, years.map((year) => [year!.id, year!.revision, year!.transactionIds.length, year!.capitalCarryFoward])]);
    },
    // The resource helper is new on every render but always the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, userId]
  );
};

/** Write a backup as a new company. Existing companies are never touched. */
export const useRestoreBackup = () => {
  const db = useFirestore();
  const { getRef: getCompanyRef } = useCompanyResource();
  const { getRef: getFYRef } = useFYResource();
  const { id: userId } = useCurrentUserStrict();
  const companies = useCompanyList();

  return async (backup: Backup, onProgress?: (label: string) => void): Promise<Company> => {
    const { company, years } = prepareRestore(backup, {
      userId,
      takenNames: companies.map((item) => item.name),
      newId: uuidv4,
    });
    const started: string[] = [];
    try {
      for (const year of years) {
        onProgress?.(`Saving FY ${year.name}`);
        started.push(year.id);
        await syncFullYear(db, year);
      }
      // The company comes last, so a half-restored one never shows up.
      await setDoc(getCompanyRef(company.id), toFirestorePayload(company));
    } catch (error) {
      for (const id of started) {
        try {
          await deleteYearData(db, id, userId);
          await deleteDoc(getFYRef(id));
        } catch {
          // Nothing lists these documents; the restore error below is what matters.
        }
      }
      throw error;
    }
    return company;
  };
};

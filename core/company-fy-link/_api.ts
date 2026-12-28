"use client";

import { APIError } from "@/rng-resource";
import {
  arrayUnion,
  deleteDoc,
  getDoc,
  updateDoc,
} from "firebase/firestore";
import { useCurrentUserStrict } from "../auth";
import { Company } from "../company";
import { FY } from "../fy";
import { assertDocOwnedByUser } from "../ownership";
import { useCompanyResource, useFYResource } from "../resources";
import { type FYLink, createFYLinkData } from "./_schema";
import { useFirestore } from "@/core/firebase";
import { deleteYearBills, useBillStorage } from "../bills/_api";
import { deleteYearData } from "../year/io";
import { forgetYear, needAllSent } from "../year/sessions";

export const useLinkFYToCompany = () => {
  const { getRef: getRefByID } = useCompanyResource();
  const { id: userId } = useCurrentUserStrict();

  return async (payload: FY) => {
    assertDocOwnedByUser(payload.userId, userId);
    const companyRef = getRefByID(payload.companyId);
    const snap = await getDoc(companyRef);
    if (!snap.exists()) {
      throw new APIError("The company could not be read.");
    }
    const company = snap.data() as Company;
    assertDocOwnedByUser(company.userId, userId);
    if (company.id !== payload.companyId) {
      throw new APIError("The company could not be read.");
    }

    await updateDoc(companyRef, {
      fy: arrayUnion(createFYLinkData(payload)),
    });
  };
};

export const useDeleteFYLink = (fy: FYLink | FY) => {
  const { getRef: getRefByID } = useCompanyResource();
  const { getRef: getFYRef } = useFYResource();
  const { id: userId } = useCurrentUserStrict();
  const db = useFirestore();
  const storage = useBillStorage();

  return async () => {
    // Nothing may still be on its way into the year that is being deleted.
    await needAllSent(userId, db);
    const companySnap = await getDoc(getRefByID(fy.companyId));
    if (!companySnap.exists()) {
      throw new APIError("The company could not be read.");
    }
    const company = companySnap.data() as Company;
    assertDocOwnedByUser(company.userId, userId);
    const fySnap = await getDoc(getFYRef(fy.id));
    if (fySnap.exists()) {
      assertDocOwnedByUser((fySnap.data() as FY).userId, userId);
    } else if ("userId" in fy) {
      assertDocOwnedByUser(fy.userId, userId);
    }
    // The year before stays locked; with no later year it can be unlocked by hand.
    const nextLinks = (company.fy ?? []).filter((year) => year.id !== fy.id);

    // Books, entries and vouchers first: if this stops halfway, the year is
    // still listed and deleting it again finishes the job.
    if (fySnap.exists()) {
      await deleteYearBills(storage, userId, fy.id);
      await deleteYearData(db, fy.id, userId);
    }

    await updateDoc(getRefByID(fy.companyId), { fy: nextLinks });
    await deleteDoc(getFYRef(fy.id));
    await forgetYear(userId, fy.id);
  };
};

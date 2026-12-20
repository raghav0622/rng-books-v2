"use client";

import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import {
  arrayUnion,
  deleteDoc,
  getDoc,
  updateDoc,
} from "firebase/firestore";
import { useCurrentUserStrict } from "../auth";
import { Company, useComapanyData } from "../company";
import { FY } from "../fy";
import { assertDocOwnedByUser } from "../ownership";
import { useCompanyResource, useFYResource } from "../resources";
import { FYLink, createFYLinkData } from "./_schema";
import { useFirestore } from "reactfire";
import { deleteYearBills, useBillStorage } from "../bills/_api";
import { deleteYearData } from "../year/io";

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

export const useUpdateLinkData = () => {
  const { getRef: getRefByID } = useCompanyResource();
  const { getByIdStrict } = useComapanyData();

  return async (payload: FYLink) => {
    const data = getByIdStrict(payload.companyId);
    const companyRef = getRefByID(payload.companyId);

    const newFY = data.fy.map((d) => {
      if (d.id === payload.id) {
        return payload;
      }
      return d;
    });

    await updateDoc(companyRef, {
      fy: newFY,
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
    const years = [...(company.fy ?? [])].sort(
      (left, right) =>
        fireDate(left.fyEnd).getTime() - fireDate(right.fyEnd).getTime()
    );
    const isLatest = years[years.length - 1]?.id === fy.id;
    const previous = years.length > 1 ? years[years.length - 2] : undefined;
    const nextLinks = (company.fy ?? [])
      .filter((year) => year.id !== fy.id)
      .map((year) =>
        isLatest && previous && year.id === previous.id
          ? { ...year, locked: false }
          : year
      );

    // Books, entries and vouchers first: if this stops halfway, the year is
    // still listed and deleting it again finishes the job.
    if (fySnap.exists()) {
      await deleteYearBills(storage, userId, fy.id);
      await deleteYearData(db, fy.id, userId);
    }

    if (isLatest && previous) {
      await updateDoc(getFYRef(previous.id), { locked: false });
    }

    await updateDoc(getRefByID(fy.companyId), { fy: nextLinks });
    await deleteDoc(getFYRef(fy.id));
  };
};

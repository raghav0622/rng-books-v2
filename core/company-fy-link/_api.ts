"use client";

import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import {
  arrayUnion,
  deleteDoc,
  getDoc,
  updateDoc,
} from "firebase/firestore";
import { Company, useComapanyData } from "../company";
import { FY } from "../fy";
import { useCompanyResource, useFYResource } from "../resources";
import { FYLink, createFYLinkData } from "./_schema";

export const useLinkFYToCompany = () => {
  const { getRef: getRefByID } = useCompanyResource();

  return async (payload: FY) => {
    const companyRef = getRefByID(payload.companyId);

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

  return async () => {
    const companySnap = await getDoc(getRefByID(fy.companyId));
    if (!companySnap.exists()) {
      throw new APIError("The company could not be read.");
    }
    const company = companySnap.data() as Company;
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

    if (isLatest && previous) {
      await updateDoc(getFYRef(previous.id), { locked: false });
    }

    await updateDoc(getRefByID(fy.companyId), { fy: nextLinks });
    await deleteDoc(getFYRef(fy.id));
  };
};

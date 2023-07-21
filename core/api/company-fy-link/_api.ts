"use client";

import { useCompanyResource, useFYResource } from "@/core/api/resources";
import {
  arrayRemove,
  arrayUnion,
  deleteDoc,
  updateDoc,
} from "firebase/firestore";
import { useComapanyData } from "../company";
import { FY } from "../fy";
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
    await updateDoc(getRefByID(fy.companyId), {
      fy: arrayRemove(createFYLinkData(fy)),
    });

    await deleteDoc(getFYRef(fy.id));
  };
};

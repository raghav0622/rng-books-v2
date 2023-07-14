"use client";
import {
  arrayRemove,
  arrayUnion,
  deleteDoc,
  updateDoc,
} from "firebase/firestore";
import { z } from "zod";
import {
  Company,
  useComapanyData,
  useCompanyResource,
} from "../company/_schema";
import { FY, FYSchema, useFYResource } from "../fy";

export const FYLink = FYSchema.pick({
  id: true,
  finalizedAndLocked: true,
  fyEnd: true,
  fyStart: true,
  name: true,
  order: true,
  companyId: true,
});

export type FYLink = z.infer<typeof FYLink>;

export const createFYLinkData = ({
  id,
  finalizedAndLocked,
  fyEnd,
  fyStart,
  name,
  companyId,
  order,
}: FY | FYLink) =>
  ({
    id,
    finalizedAndLocked,
    fyEnd,
    fyStart,
    name,
    companyId,
    order,
  } as FYLink);

export const useLinkFYToCompany = () => {
  const { getRef: getRefByID } = useCompanyResource();

  return async (payload: FY, company: Company) => {
    const companyRef = getRefByID(company.id);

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

export const useDeleteFY = (fy: FYLink | FY) => {
  const { getRef: getRefByID } = useCompanyResource();
  const { getRef: getFYRef } = useFYResource();

  return async () => {
    await updateDoc(getRefByID(fy.companyId), {
      fy: arrayRemove(createFYLinkData(fy)),
    });

    await deleteDoc(getFYRef(fy.id));
  };
};

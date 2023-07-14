import { useCompanyResource, useFYResource } from "@/core/resource";
import { Company, FY, FYLink, createFYLinkData } from "@/core/schema";
import {
  arrayRemove,
  arrayUnion,
  deleteDoc,
  updateDoc,
} from "firebase/firestore";
import { useComapanyData } from "./_company";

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

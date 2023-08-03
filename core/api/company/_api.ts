"use client";

import { deleteDoc, query, setDoc, updateDoc, where } from "firebase/firestore";
import { useFirestoreCollectionData } from "reactfire";

import { useCompanyResource, useFYResource } from "@/core/api/resources";
import { APIError } from "@/rng-resource";
import { v4 as uuidv4 } from "uuid";
import { useCurrentUserStrict } from "../auth";
import { FY } from "../fy";
import { Company, CreateOrUpdateCompany } from "./_schema";

export function useValidateCreateOrUpdateCompany() {
  const existingCompanies = useCompanyList();

  return async function (payload: CreateOrUpdateCompany) {
    if (
      existingCompanies.filter((val) => val.name === payload.name).length > 0
    ) {
      throw new APIError("Company Name already in use!", "name");
    }

    return payload;
  };
}

export const useCompanyList = () => {
  const user = useCurrentUserStrict();
  const { baseref } = useCompanyResource();
  const q = query(baseref, where("userId", "==", user.id));
  const data = useFirestoreCollectionData(q, { suspense: true }).data;

  return data as Company[];
};

export const useComapanyData = () => {
  const data = useCompanyList();

  const getByIdStrict = (id: string): Company => {
    const result = data.filter((d) => d.id === id);

    if (result.length === 0) {
      throw new Error("Comapny Data not available");
    }

    return result[0] as Company;
  };

  return { getByIdStrict };
};

export const useCreateCompany = () => {
  const { getRef } = useCompanyResource();
  const validate = useValidateCreateOrUpdateCompany();
  const { id: userId } = useCurrentUserStrict();

  return async (payload: CreateOrUpdateCompany): Promise<Company> => {
    const data = await validate(payload);

    const updatedPayload = {
      id: uuidv4(),
      userId,
      fy: [],
      ...data,
    } as Company;

    await setDoc(getRef(updatedPayload.id), updatedPayload);

    return updatedPayload;
  };
};

export const useUpdateCompany = () => {
  const { getRef: getRefByID } = useCompanyResource();
  const validate = useValidateCreateOrUpdateCompany();

  return async (payload: CreateOrUpdateCompany, id: string): Promise<void> => {
    await validate(payload);

    const companyRef = getRefByID(id);

    await updateDoc(companyRef, {
      ...payload,
    });
  };
};

export const useDeleteCompany = () => {
  const { getRef: getRefByID } = useCompanyResource();

  return async (id: string): Promise<void> => {
    const companyRef = getRefByID(id);

    await deleteDoc(companyRef);
  };
};

export const useCompanyFYList = (id: string) => {
  const { ref } = useFYResource();

  const q = query(ref, where("companyId", "==", id));

  const data = useFirestoreCollectionData(q).data as FY[];

  return data;
};

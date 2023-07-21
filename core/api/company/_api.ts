"use client";

import { addDoc, deleteDoc, query, updateDoc, where } from "firebase/firestore";
import { useFirestoreCollectionData } from "reactfire";

import { useCompanyResource } from "@/core/api/resources";
import { APIError } from "@/rng-resource";
import { useCurrentUserStrict } from "../auth";
import { updateDocId } from "../common";
import { Company, CreateOrUpdateCompany } from "./_schema";

export function useValidateCreateOrUpdateCompany() {
  const existingCompanies = useCompanyList();

  return async function (name: string) {
    if (existingCompanies.filter((val) => val.name === name).length > 0) {
      throw new APIError("Company Name already in use!", "name");
    }

    return name;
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

export const CanInitiateFY = (company: Company) => {
  const count = company.fy.length;

  if (count > 0) {
    return false;
  }

  return true;
};

export const CanDeleteCompany = (company: Company) => {
  const count = company.fy.length;

  if (count > 0) {
    return false;
  }

  return true;
};

export const useCreateCompany = () => {
  const { ref } = useCompanyResource();
  const validate = useValidateCreateOrUpdateCompany();
  const { id: userId } = useCurrentUserStrict();

  return async (payload: CreateOrUpdateCompany): Promise<Company> => {
    const name = await validate(payload.name);

    const updatedPayload = {
      name,
      id: "",
      userId,
      fy: [],
    } as Company;

    const companyRef = await addDoc(ref, updatedPayload);

    await updateDocId(companyRef);

    const finalPayload = { ...updatedPayload, id: companyRef.id } as Company;

    return finalPayload;
  };
};

export const useUpdateCompany = () => {
  const { getRef: getRefByID } = useCompanyResource();
  const validate = useValidateCreateOrUpdateCompany();

  return async (payload: CreateOrUpdateCompany, id: string): Promise<void> => {
    const name = await validate(payload.name);

    const companyRef = getRefByID(id);

    await updateDoc(companyRef, {
      name,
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

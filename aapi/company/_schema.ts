"use client";

import { addDoc, deleteDoc, query, updateDoc, where } from "firebase/firestore";
import { useFirestoreCollectionData } from "reactfire";
import z from "zod";

import { useCurrentUserStrict } from "@/aapi/user";

import { APIError, useCreateResource } from "@/resource";
import { string } from "@/schema-utils";
import { updateDocId } from "../_common";
import { FYLink } from "../company-fy-link/_schema";

export const CompanySchema = z.object({
  id: string,
  name: string,
  userId: string,
  fy: z.array(FYLink),
});

export type Company = z.infer<typeof CompanySchema>;

export const useCompanyResource = () =>
  useCreateResource({
    name: "company",
    schema: CompanySchema,
  });

export const CreateOrUpdateCompanySchema = z.object({
  name: string,
  // fyStart: number.refine((val) => val > 1901 && val < 2099, {
  //   message: "Invalid year",
  // }),
  // capital: numberPositive,
  // cash: number.optional(),
});

export type CreateOrUpdateCompany = z.infer<typeof CreateOrUpdateCompanySchema>;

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

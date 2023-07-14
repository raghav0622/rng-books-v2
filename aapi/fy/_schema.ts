"use client";

import z from "zod";

import { useCreateResource } from "@/resource";
import { boolean, date, number, string } from "@/schema-utils";
import { setDoc, updateDoc } from "firebase/firestore";
import { Company } from "../company";

import {
  FYLink,
  createFYLinkData,
  useLinkFYToCompany,
  useUpdateLinkData,
} from "../company-fy-link/_schema";

export const FYSchema = z.object({
  id: string,
  companyId: string,
  userId: string,
  order: number,
  finalizedAndLocked: boolean,

  name: string,

  fyStart: date,
  fyEnd: date,
});

export type FY = z.infer<typeof FYSchema>;

export const useFYResource = () =>
  useCreateResource({
    name: "fy",
    schema: FYSchema,
  });

export const InitiateFYSchema = z.object({
  startYear: number.refine((v) => v > 1999 && v < 2100, {
    message: "Invalid year!",
  }),
});

export type InitiateFY = z.infer<typeof InitiateFYSchema>;

export const useInitiateFY = () => {
  const { ref, getRef: getRefByID } = useFYResource();
  const link = useLinkFYToCompany();

  return async (payload: InitiateFY, company: Company): Promise<FY> => {
    const { startYear } = payload;
    const id = `${company.name.replace(/ /g, "_")}_${startYear.toString()}_${(
      startYear + 1
    )
      .toString()
      .slice(-2)}`;

    const ref = getRefByID(id);

    const finalPayload = {
      id,
      order: company.fy.length + 1,
      companyId: company.id,
      userId: company.userId,
      finalizedAndLocked: false,
      name: `FY ${startYear.toString()}-${(startYear + 1)
        .toString()
        .slice(-2)}`,
      fyStart: new Date(startYear, 3, 1),
      fyEnd: new Date(startYear + 1, 2, 31),
    } as FY;

    await setDoc(ref, finalPayload);

    await link(finalPayload, company);

    return finalPayload;
  };
};

export const useToggleLock = (fy: FY | FYLink) => {
  const { getRef: getRefByID } = useFYResource();

  const updateLinkData = useUpdateLinkData();

  return async (toggle: boolean) => {
    await updateDoc(getRefByID(fy.id), { finalizedAndLocked: toggle });

    await updateLinkData(
      createFYLinkData({ ...fy, finalizedAndLocked: toggle })
    );
  };
};

export const useFYDataOnce = (id: string) => {
  return id;
};

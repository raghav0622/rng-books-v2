"use client";

import { setDoc } from "firebase/firestore";

import { cleanEmpty } from "@/schema-utils";
import { Company } from "../company";
import { useLinkFYToCompany } from "../company-fy-link/_api";
import { Group } from "../group";
import { useFYResource } from "../resources";
import { FY, InitiateFY } from "./_schema";

export const CommonGroups = [
  {
    id: "bank-accounts",
    name: "Bank Accounts",
    capital: false,
    group: null,
    primary: false,
    editable: false,
    type: "Account",
  },
  {
    id: "saving-accounts",
    name: "Saving Accounts",
    capital: false,
    group: "bank-accounts",
    primary: true,
    editable: false,
    type: "Account",
  },
  {
    id: "overdraft-accounts",
    name: "Overdraft Accounts",
    capital: false,
    group: "bank-accounts",
    primary: true,
    editable: false,
    type: "Account",
  },
  {
    id: "fixed-deposits",
    name: "Fixed Deposits",
    capital: false,
    group: "bank-accounts",
    primary: true,
    editable: false,
    type: "Account",
  },
  {
    id: "fixed-assets",
    name: "Fixed Assets",
    capital: false,
    group: null,
    primary: true,
    editable: false,
    type: "Account",
  },
  {
    id: "other-accounts",
    name: "Other Accounts",
    capital: false,
    group: null,
    primary: false,
    editable: false,
    type: "Account",
  },
] as Pick<
  Group,
  "id" | "name" | "editable" | "type" | "primary" | "capital" | "group"
>[];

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

    const commonGroupData = {
      recordType: "group",
      userId: company.userId,
      balance: 0,
      companyFYId: id,
      companyId: company.id,
      watch: [],
    } as Partial<Group>;

    const defaultGroups = CommonGroups.map((i) =>
      cleanEmpty({ ...commonGroupData, ...i })
    ) as Group[];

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
      books: [],
      groupIds: defaultGroups.map((g) => g.id),
      groups: defaultGroups,
      bookIds: [],
      transactionIds: [],
      transactions: [],
      capital: {
        backForward: payload.capitalBackForward,
        carryForward: 0,
        watch: [],
      },
    } as FY;

    await setDoc(ref, finalPayload);

    await link(finalPayload);

    return finalPayload;
  };
};

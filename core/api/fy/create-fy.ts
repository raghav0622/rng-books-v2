"use client";

import { setDoc } from "firebase/firestore";
import { Company } from "../company";
import { useLinkFYToCompany } from "../company-fy-link";
// import { Group } from "../group";
import { accountGroupOptions } from "../account";
import { Group } from "../group";
import { useFYResource } from "../resources";
import { CreateFYPayload, FY } from "./_schema";

export const InitalGroups = () => {
  const commonAccountGroupData = {
    editable: false,
    group: "balance-sheet",

    balance: 0,
    watch: [],

    type: "Account",
    recordType: "group",
    description: null,
  } as Omit<Group, "id" | "name" | "summarize">;

  const createAccountGroup = (name: string, summarize: boolean) => {
    return {
      ...commonAccountGroupData,
      id: name,
      name,
      summarize,
    } as Group;
  };

  const groups = [
    {
      id: "Capital",
      name: "Capital A/c",
      balance: 0,
      editable: false,
      group: "balance-sheet",
      recordType: "group",
      summarize: false,
      type: "Ledger",
      watch: [],
      description: null,
    },
    ...accountGroupOptions.map((i) =>
      createAccountGroup(i, !!!i.startsWith("Other"))
    ),
  ] as Group[];

  const groupIds = groups.map((i) => i.id);

  return { groups, groupIds } as Pick<FY, "groupIds" | "groups">;
};

export const useCreateFY = () => {
  const { getRef } = useFYResource();
  const link = useLinkFYToCompany();

  return async (payload: CreateFYPayload, company: Company): Promise<FY> => {
    const { startYear, capitalBackForward } = payload;

    const id = `${company.name.replace(/ /g, "_")}_${startYear.toString()}_${(
      startYear + 1
    )
      .toString()
      .slice(-2)}`.toLocaleLowerCase();

    const ref = getRef(id);

    const finalPayload = {
      id,
      companyId: company.id,
      userId: company.userId,

      name: `${startYear.toString()}-${(startYear + 1).toString().slice(-2)}`,

      fyStart: new Date(startYear, 3, 1),
      fyEnd: new Date(startYear + 1, 2, 31),

      capitalBackForward,
      capitalCarryFoward: capitalBackForward,
      capitalWatch: [],

      accounts: [],
      accountsIds: [],

      ledgers: [],
      ledgersIds: [],

      ...InitalGroups(),

      // transactionIds: [],
      // transactions: [],
    } as FY;

    await setDoc(ref, finalPayload);

    await link(finalPayload);

    return finalPayload;
  };
};

"use client";

import { setDoc } from "firebase/firestore";
import { Company } from "../company";
import { useLinkFYToCompany } from "../company-fy-link";
// import { Group } from "../group";
import { useFYResource } from "../resources";
import { CreateFYPayload, FY } from "./_schema";

// export const AccountGroups = () => {
//   const commonGroupData = {
//     editable: false,
//     group: "balance-sheet",

//     balance: 0,
//     watch: [],

//     type: "Account",
//     recordType: "group",
//   } as Omit<Group, "id" | "name" | "summarize">;

//   const createGroup = (name: string, summarize: boolean) => {
//     return {
//       ...commonGroupData,
//       id: `${name.replace(/ /g, "-")}`.toLowerCase(),
//       name,
//       summarize,
//     } as Group;
//   };

//   return [
//     createGroup("Saving Accounts", true),
//     createGroup("Overdraft Accounts", true),
//     createGroup("Fixed Deposits", true),

//     createGroup("Other Bank Accounts", true),

//     createGroup("Fixed Assets", true),

//     createGroup("Other Accounts", true),
//   ] as Group[];
// };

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

      groups: [],
      groupIds: [],

      // transactionIds: [],
      // transactions: [],
    } as FY;

    await setDoc(ref, finalPayload);

    await link(finalPayload);

    return finalPayload;
  };
};

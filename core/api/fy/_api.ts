"use client";

import { setDoc, updateDoc } from "firebase/firestore";

import { useFYResource } from "@/core/api/resources";
import { useFYState, useSyncedState } from "@/core/api/state";
import { cleanEmpty } from "@/schema-utils";
import { cloneDeep } from "lodash";
import { Company } from "../company";
import { useLinkFYToCompany, useUpdateLinkData } from "../company-fy-link/_api";
import { FYLink, createFYLinkData } from "../company-fy-link/_schema";
import { Group } from "../group";
import { FY, InitiateFY } from "./_schema";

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
      editable: true,
      balance: 0,
      companyFYId: id,
      companyId: company.id,
      watch: [],
      group: undefined,
      capital: false,
    } as Partial<Group>;
    const defaultGroups = [
      cleanEmpty({
        ...commonGroupData,
        id: "bank-accounts",
        name: "Bank Accounts",
        capital: false,
        primary: false,
        type: "Account",
      } as Group),
      cleanEmpty({
        ...commonGroupData,
        id: "saving-accounts",
        name: "Saving Accounts",
        capital: false,
        primary: false,
        type: "Account",
        group: "bank-accounts",
      } as Group),
      cleanEmpty({
        ...commonGroupData,
        id: "od-accounts",
        name: "Overdraft Accounts",
        capital: false,
        primary: false,
        type: "Account",
        group: "bank-accounts",
      } as Group),
      cleanEmpty({
        ...commonGroupData,
        id: "fd-accounts",
        name: "Fixed Deposits",
        capital: false,
        primary: false,
        type: "Account",
        group: "bank-accounts",
      } as Group),

      cleanEmpty({
        ...commonGroupData,
        id: "fa-accounts",
        name: "Fixed Assets",
        capital: false,
        primary: false,
        type: "Account",
      } as Group),
      cleanEmpty({
        ...commonGroupData,
        id: "saving-accounts-interest",
        name: "Interest - Saving Accounts",
        capital: false,
        primary: false,
        type: "Ledger",
        group: "interest",
      } as Group),
      cleanEmpty({
        ...commonGroupData,
        id: "saving-accounts-tds",
        name: "TDS - Saving Accounts",
        capital: false,
        primary: false,
        type: "Ledger",
      } as Group),

      cleanEmpty({
        ...commonGroupData,
        id: "od-accounts-interest",
        name: "Interest - Overdraft Accounts",
        capital: false,
        primary: false,
        type: "Ledger",
        group: "interest",
      } as Group),

      cleanEmpty({
        ...commonGroupData,
        id: "other-accounts-interest",
        name: "Interest - Other Accounts",
        capital: false,
        primary: false,
        type: "Ledger",
        group: "interest",
      } as Group),

      cleanEmpty({
        ...commonGroupData,
        id: "od-accounts-tds",
        name: "TDS - Overdraft Accounts",
        capital: false,
        primary: false,
        type: "Ledger",
      } as Group),

      cleanEmpty({
        ...commonGroupData,
        id: "fd-accounts-interest",
        name: "Interest - Fixed Deposits",
        capital: false,
        primary: false,
        type: "Ledger",
        group: "interest",
      } as Group),
      cleanEmpty({
        ...commonGroupData,
        id: "fd-accounts-tds",
        name: "TDS - Fixed Deposits",
        capital: false,
        primary: false,
        type: "Ledger",
      } as Group),

      cleanEmpty({
        ...commonGroupData,
        id: "other-accounts",
        name: "Other Accounts",
        capital: false,
        primary: false,
        type: "Account",
      } as Group),

      cleanEmpty({
        ...commonGroupData,
        id: "interest",
        name: "Interest",
        capital: true,
        primary: false,
        type: "Ledger",
      } as Group),

      cleanEmpty({
        ...commonGroupData,
        id: "profit&loss",
        name: "Profit & Loss",
        capital: true,
        primary: true,
        type: "Ledger",
      } as Group),

      cleanEmpty({
        ...commonGroupData,
        id: "fa-accounts-depriciation",
        name: "Depriciation",
        group: "profit&loss",
        capital: false,
        primary: false,
        type: "Ledger",
      } as Group),
    ] as Group[];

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

export const useUpdateFYData = () => {
  const { getRef } = useFYResource();
  return async (payload: FY) => {
    await updateDoc(getRef(payload.id), cleanEmpty(payload));
  };
};

export const useSyncAPI = () => {
  const { getRef } = useFYResource();
  const fy = useFYState();
  const { synced, setSynced } = useSyncedState();

  return async () => {
    if (!synced) {
      const payload = { ...cloneDeep(fy) } as FY;
      await updateDoc(getRef(payload.id), payload);
      setSynced(true);
    }
  };
};

"use client";

import { doc, setDoc, updateDoc } from "firebase/firestore";

import { useFYResource } from "@/app-resources";
import { Company, FY, FYLink, InitiateFY, createFYLinkData } from "@/schema";
import { useFYValue, useSyncedState } from "@/state";
import { cloneDeep } from "lodash";
import { useFirestore, useFirestoreDocDataOnce } from "reactfire";
import { useLinkFYToCompany, useUpdateLinkData } from "./_company-fy-link";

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
      books: [],
      groups: [],
      bookIds: [],
      transactionIds: [],
      transactions: [],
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

export const useFYDataOnce = (id: string): FY => {
  const firestore = useFirestore();
  const docref = doc(firestore, "fy/" + id);

  const data = useFirestoreDocDataOnce(docref, { suspense: true }).data as FY;

  return data;
};

export const useUpdateFYData = () => {
  const { getRef } = useFYResource();
  return async (payload: FY) => {
    await updateDoc(getRef(payload.id), { ...cloneDeep(payload) });
  };
};

export const useSyncAPI = () => {
  const { getRef } = useFYResource();
  const fy = useFYValue();
  const [synced, setSynced] = useSyncedState();

  return async () => {
    if (!synced) {
      const payload = { ...cloneDeep(fy) } as FY;
      await updateDoc(getRef(payload.id), payload);
      setSynced(true);
    }
  };
};

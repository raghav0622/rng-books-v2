"use client";

import { updateDoc } from "firebase/firestore";

import { useFYResource } from "@/core/api/resources";
import { useFYState, useSyncedState } from "@/core/api/state";
import { cleanEmpty } from "@/schema-utils";
import { cloneDeep } from "lodash";
import { useUpdateLinkData } from "../company-fy-link/_api";
import { FYLink, createFYLinkData } from "../company-fy-link/_schema";
import { FY } from "./_schema";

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

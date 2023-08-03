"use client";

import { updateDoc } from "firebase/firestore";

import { useFYResource } from "@/core/api/resources";
import { useFYState, useSyncedState } from "@/core/api/state";
import { cleanEmpty } from "@/schema-utils";
import { cloneDeep } from "lodash";
import { FY } from "./_schema";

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

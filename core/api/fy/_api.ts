"use client";

import { updateDoc } from "firebase/firestore";

import { useFYResource } from "@/core/api/resources";
import { useFYWatch, useSyncStateAPI } from "@/core/api/state";
import { cleanEmpty } from "@/schema-utils";
import { cloneDeep } from "lodash";
import { FY } from "./_schema";

export const useUpdateFYData = () => {
  const { getRef } = useFYResource();
  return async (payload: FY) => {
    await updateDoc(getRef(payload.id), cleanEmpty({ ...cloneDeep(payload) }));
  };
};

export const useSyncAPI = () => {
  const { getRef } = useFYResource();
  const fy = useFYWatch();
  const { synced, setSynced } = useSyncStateAPI();

  return async () => {
    if (!synced) {
      const payload = { ...cloneDeep(fy) } as FY;
      await updateDoc(getRef(payload.id), payload);
      setSynced(true);
    }
  };
};

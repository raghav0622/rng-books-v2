"use client";

import { updateDoc } from "firebase/firestore";

import { toFirestorePayload } from "@/schema-utils";
import { useFYResource } from "../resources";
import { useFYWatch, useSyncStateAPI } from "../state";
import { FY } from "./_schema";

export const useUpdateFYData = () => {
  const { getRef } = useFYResource();
  return async (payload: FY) => {
    await updateDoc(getRef(payload.id), toFirestorePayload(payload));
  };
};

export const useSyncAPI = () => {
  const { getRef } = useFYResource();
  const fy = useFYWatch();
  const { synced, setSynced } = useSyncStateAPI();

  return async () => {
    if (!synced && !fy.locked) {
      const payload = toFirestorePayload(fy) as Record<string, unknown>;
      delete payload.company;
      await updateDoc(getRef(fy.id), payload);
      setSynced(true);
    }
  };
};

"use client";

import { useFirestore } from "reactfire";
import { useCurrentUserStrict } from "../auth";
import { assertDocOwnedByUser } from "../ownership";
import { syncFullYear } from "../year/io";
import { FY } from "./_schema";

export const useUpdateFYData = () => {
  const db = useFirestore();
  const { id: userId } = useCurrentUserStrict();
  return async (payload: FY) => {
    assertDocOwnedByUser(payload.userId, userId);
    await syncFullYear(db, payload);
  };
};
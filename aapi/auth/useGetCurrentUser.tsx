"use client";

import { useUserResource } from "@/aapi/user";
import { useFirestoreDocData, useSigninCheck } from "reactfire";

export const useGetCurrentUser = () => {
  const {
    data: { user },
  } = useSigninCheck();

  const { getRefByID } = useUserResource();

  const userDoc = useFirestoreDocData(getRefByID(user?.uid || " "));

  return userDoc.data;
};

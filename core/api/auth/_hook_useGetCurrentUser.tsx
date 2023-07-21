"use client";

import { useUserResource } from "@/core/api/resources";
import { useFirestoreDocData, useSigninCheck } from "reactfire";
import { User } from "./_schema";

export const useGetCurrentUser = () => {
  const {
    data: { user },
  } = useSigninCheck();

  const { getRef: getRefByID } = useUserResource();

  const userDoc = useFirestoreDocData(getRefByID(user?.uid || " "))
    .data as User;

  return userDoc;
};

"use client";

import { useFirestoreDocData, useSigninCheck } from "reactfire";
import { User } from "./_schema";
import { useUserResource } from "../resources";

export const useGetCurrentUser = () => {
  const {
    data: { user },
  } = useSigninCheck();

  const { getRef: getRefByID } = useUserResource();

  const userDoc = useFirestoreDocData(getRefByID(user?.uid || " "))
    .data as User;

  return userDoc;
};

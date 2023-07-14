import { useUserResource } from "@/app-resources";
import { User } from "@/schema";
import { useFirestoreDocData, useSigninCheck } from "reactfire";

export const useGetCurrentUser = () => {
  const {
    data: { user },
  } = useSigninCheck();

  const { getRef: getRefByID } = useUserResource();

  const userDoc = useFirestoreDocData(getRefByID(user?.uid || " "))
    .data as User;

  return userDoc;
};

"use client";

import { useAuth } from "reactfire";

export const useLogout = () => {
  const auth = useAuth();

  const mutate = async () => {
    await auth.signOut();
  };

  return mutate;
};

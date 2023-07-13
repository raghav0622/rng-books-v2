"use client";

import { useAuth } from "reactfire";

const useLogout = () => {
  const auth = useAuth();

  const mutate = async () => {
    await auth.signOut();
  };

  return mutate;
};

export default useLogout;

"use client";

import { UserLogin } from "@/aapi/user";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useAuth } from "reactfire";

const useLogin = () => {
  const auth = useAuth();

  const mutate = async (payload: UserLogin): Promise<void> => {
    await signInWithEmailAndPassword(auth, payload.email, payload.password);
  };

  return mutate;
};

export default useLogin;

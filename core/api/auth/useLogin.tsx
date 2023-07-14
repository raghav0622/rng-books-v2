import { UserLogin } from "@/core/schema";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useAuth } from "reactfire";

export const useLogin = () => {
  const auth = useAuth();

  const mutate = async (payload: UserLogin): Promise<void> => {
    await signInWithEmailAndPassword(auth, payload.email, payload.password);
  };

  return mutate;
};

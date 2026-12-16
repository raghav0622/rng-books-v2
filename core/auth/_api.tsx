"use client";

import { APIError } from "@/rng-resource";
import {
  AuthErrorCodes,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { clearIndexedDbPersistence, setDoc, terminate } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth, useFirestore, useSigninCheck } from "reactfire";
import { useUserResource } from "../resources";
import { CreateUser, User, UserLogin } from "./_schema";

export const useLogout = () => {
  const auth = useAuth();
  const db = useFirestore();

  const mutate = async () => {
    await auth.signOut();
    // Remove this account's books from the on-device cache, then reload clean.
    try {
      await terminate(db);
      await clearIndexedDbPersistence(db);
    } catch {
      // Cache could not be cleared (e.g. another tab open); signing out still worked.
    }
    window.location.assign("/");
  };

  return mutate;
};

export type AuthorizationProps = {
  redirectAuthenticatedTo?: string;
  redirectUnAuthenticatedTo?: string;
};

export const useAuthorization = ({
  redirectAuthenticatedTo,
  redirectUnAuthenticatedTo,
}: AuthorizationProps) => {
  const {
    data: { signedIn },
  } = useSigninCheck({
    suspense: true,
  });
  const router = useRouter();

  useEffect(() => {
    if (signedIn) {
      if (redirectAuthenticatedTo) {
        router.push(redirectAuthenticatedTo);
      }
    } else {
      if (redirectUnAuthenticatedTo) {
        router.push(redirectUnAuthenticatedTo);
      }
    }
  }, [signedIn, redirectAuthenticatedTo, redirectUnAuthenticatedTo]);
};

export const useLogin = () => {
  const auth = useAuth();

  const mutate = async (payload: UserLogin): Promise<void> => {
    try {
      await signInWithEmailAndPassword(auth, payload.email, payload.password);
    } catch (err) {
      const code =
        err && typeof err === "object" && "code" in err
          ? String(err.code)
          : "";

      if (
        code === "auth/invalid-credential" ||
        code === "auth/wrong-password" ||
        code === "auth/user-not-found" ||
        code === "auth/invalid-email"
      ) {
        throw new APIError("Email or password is incorrect", "password");
      }

      throw new APIError("Unable to sign in. Please try again.");
    }
  };

  return mutate;
};

export const useSignUp = () => {
  const auth = useAuth();
  const { getRef: getRefByID } = useUserResource();

  const mutate = async (payload: CreateUser): Promise<User> => {
    try {
      const {
        user: { uid, email },
      } = await createUserWithEmailAndPassword(
        auth,
        payload.email,
        payload.password
      );

      const newUserRef = getRefByID(uid);

      const newUser = {
        emailVerified: false,
        id: uid,
        email: email,
        name: payload.name,
        photoUrl: "",
      } as User;

      await setDoc(newUserRef, newUser);

      return newUser;
    } catch (err) {
      const code =
        err && typeof err === "object" && "code" in err
          ? String(err.code)
          : "";

      if (code === AuthErrorCodes.EMAIL_EXISTS) {
        throw new APIError("Email is already linked with another account", "email");
      }

      if (code === "auth/weak-password") {
        throw new APIError("Password is too weak", "password");
      }

      throw new APIError(code || "Unable to create account");
    }
  };

  return { mutate };
};

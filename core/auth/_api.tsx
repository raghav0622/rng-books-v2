"use client";

import { APIError } from "@/rng-resource";
import {
  AuthErrorCodes,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { setDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth, useFirestoreDocData, useSigninCheck } from "reactfire";
import { useUserResource } from "../resources";
import { CreateUser, User, UserLogin } from "./_schema";

export const useLogout = () => {
  const auth = useAuth();

  const mutate = async () => {
    await auth.signOut();
  };

  return mutate;
};

export const useGetCurrentUser = () => {
  const {
    data: { user },
  } = useSigninCheck({
    suspense: true,
  });

  const { getRef: getRefByID } = useUserResource();

  const userDoc = useFirestoreDocData(getRefByID(user?.uid || " "), {
    suspense: true,
  }).data as User;

  return userDoc;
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
    await signInWithEmailAndPassword(auth, payload.email, payload.password);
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
      //@ts-expect-error yolo
      if (err.code === AuthErrorCodes.EMAIL_EXISTS) {
        throw new APIError("Email is already linked with another account");
      } else {
        //@ts-expect-error yolo
        throw new APIError(err.code);
      }
    }
  };

  return { mutate };
};

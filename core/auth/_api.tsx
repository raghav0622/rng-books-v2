"use client";

import { APIError } from "@/rng-resource";
import {
  AuthErrorCodes,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { clearIndexedDbPersistence, setDoc, terminate } from "firebase/firestore";
import { useRouter } from "@/core/navigation/useRouter";
import { useEffect } from "react";
import { useAuth, useFirestore, useSigninCheck } from "reactfire";
import { turnOffLock } from "../lock/appLock";
import { useUserResource } from "../resources";
import { CreateUser, User, UserLogin } from "./_schema";

export const useLogout = () => {
  const auth = useAuth();
  const db = useFirestore();

  const mutate = async () => {
    await auth.signOut();
    // It guarded this person's books; whoever signs in next starts without it.
    turnOffLock();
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

const errorCode = (err: unknown) =>
  err && typeof err === "object" && "code" in err ? String(err.code) : "";

/** Checks the password of the person who is signed in. Needs the internet. */
export const useCheckPassword = () => {
  const auth = useAuth();

  return async (password: string): Promise<void> => {
    const person = auth.currentUser;
    if (!person?.email) {
      throw new APIError("You are signed out. Reload the page and sign in.");
    }
    try {
      await reauthenticateWithCredential(person, EmailAuthProvider.credential(person.email, password));
    } catch (err) {
      const code = errorCode(err);
      if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
        throw new APIError("Password is incorrect");
      }
      if (code === "auth/network-request-failed") {
        throw new APIError("The password can only be checked with internet. Connect and try again.");
      }
      if (code === "auth/too-many-requests") {
        throw new APIError("Too many tries. Wait a few minutes and try again.");
      }
      throw new APIError("The password could not be checked. Try again.");
    }
  };
};

/** Email a reset link. An unknown email is not reported, so nobody can test who has an account. */
export const usePasswordReset = () => {
  const auth = useAuth();

  return async (email: string): Promise<void> => {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err) {
      const code = errorCode(err);
      if (code === "auth/user-not-found") {
        return;
      }
      if (code === "auth/invalid-email") {
        throw new APIError("Enter a valid email", "email");
      }
      if (code === "auth/too-many-requests") {
        throw new APIError("Too many tries. Wait a few minutes and try again.");
      }
      throw new APIError("The email could not be sent. Check the connection and try again.");
    }
  };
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

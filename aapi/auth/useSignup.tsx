"use client";

import { CreateUser, User, useUserResource } from "@/aapi/user";
import { APIError } from "@/resource";
import { AuthErrorCodes, createUserWithEmailAndPassword } from "firebase/auth";
import { setDoc } from "firebase/firestore";
import { useAuth } from "reactfire";

const useSignUp = () => {
  const auth = useAuth();
  const { refWithConverter, getRefByID } = useUserResource();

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

export default useSignUp;

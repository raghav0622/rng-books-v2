"use client";
import { boolean, email, optionalString, string } from "@/schema-utils";

import z from "zod";

import { useCreateResource } from "@/resource";

export const UserSchema = z.object({
  id: string,
  name: string,
  email: email,
  emailVerified: boolean,
  photoUrl: optionalString,
});

export type User = z.infer<typeof UserSchema>;

export const CreateUserSchema = z.object({
  name: string,
  email: string,
  password: string,
});

export type CreateUser = z.infer<typeof CreateUserSchema>;

export const UserLoginSchema = z.object({
  email: string,
  password: string,
});

export type UserLogin = z.infer<typeof UserLoginSchema>;

export const useUserResource = () =>
  useCreateResource({
    name: "user",
    schema: UserSchema,
  });

"use client";

import {
  boolean,
  email,
  optionalString,
  password,
  string,
} from "@/schema-utils";

import z from "zod";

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
  email,
  password,
});

export type CreateUser = z.infer<typeof CreateUserSchema>;

export const UserLoginSchema = z.object({
  email,
  password: z.string().min(1),
});

export type UserLogin = z.infer<typeof UserLoginSchema>;

"use client";

import { CompanySchema, FYSchema, UserSchema } from "@/schema";
import { useCreateResource } from "./resource";

export const useUserResource = () =>
  useCreateResource({
    name: "user",
    schema: UserSchema,
  });

export const useCompanyResource = () =>
  useCreateResource({
    name: "company",
    schema: CompanySchema,
  });

export const useFYResource = () =>
  useCreateResource({
    name: "fy",
    schema: FYSchema,
  });

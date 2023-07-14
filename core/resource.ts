"use client";

import { useCreateResource } from "@/resource";
import { CompanySchema, FYSchema, UserSchema } from "./schema";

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

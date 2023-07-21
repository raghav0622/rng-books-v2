"use client";

import { CompanySchema, FYSchema, UserSchema } from "@/core/api";
import { useCreateResource } from "../../../rng-resource";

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

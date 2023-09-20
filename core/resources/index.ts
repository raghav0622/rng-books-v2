"use client";

import { useCreateResource } from "@/rng-resource";
import { UserSchema } from "../auth";
import { CompanySchema } from "../company";
import { FYSchema } from "../fy";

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

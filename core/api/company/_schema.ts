"use client";

import z from "zod";

import { string } from "@/schema-utils";
import { FYLink } from "../company-fy-link";

export const CompanySchema = z.object({
  id: string,
  name: string,
  userId: string,
  fy: z.array(FYLink),
});

export type Company = z.infer<typeof CompanySchema>;

export const CreateOrUpdateCompanySchema = z.object({ name: string });

export type CreateOrUpdateCompany = z.infer<typeof CreateOrUpdateCompanySchema>;

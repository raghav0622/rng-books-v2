"use client";

import z from "zod";

import { string } from "@/schema-utils";
import { FYLink } from "../company-fy-link";

export const CompanySchema = z.object({
  id: string,
  name: string,
  mobileNumber: string.length(10),
  email: string.email(),
  panCard: string.length(10),
  userId: string,
  fy: z.array(FYLink),
});

export type Company = z.infer<typeof CompanySchema>;

export const CreateOrUpdateCompanySchema = CompanySchema.pick({
  name: true,
  mobileNumber: true,
  email: true,
  panCard: true,
});

export type CreateOrUpdateCompany = z.infer<typeof CreateOrUpdateCompanySchema>;

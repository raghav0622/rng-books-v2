"use client";

import z from "zod";

import { string } from "@/schema-utils";
import { FYLink } from "../company-fy-link";
import { RecurringEntrySchema } from "../recurring/schedule";

export const CompanySchema = z.object({
  id: string,
  name: string,
  mobileNumber: string.length(10).optional(),
  email: string.email().optional(),
  panCard: string.length(10),
  userId: string,
  fy: z.array(FYLink),
  /** Entries posted every month. Book ids stay the same across years. */
  recurring: z.array(RecurringEntrySchema).optional(),
});

export type Company = z.infer<typeof CompanySchema>;

export const CreateOrUpdateCompanySchema = CompanySchema.pick({
  name: true,
  panCard: true,
});

export type CreateOrUpdateCompany = z.infer<typeof CreateOrUpdateCompanySchema>;

"use client";

import z from "zod";

import { string } from "@/schema-utils";
import { FYLink } from "../company-fy-link/_schema";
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

/** What people type ("abcde 1234f") is kept as "ABCDE1234F". */
const panInput = z.preprocess(
  (value) => (typeof value === "string" ? value.replace(/\s+/g, "").toUpperCase() : value),
  string.length(10, "PAN is 10 characters, e.g. ABCDE1234F")
);

export const CreateOrUpdateCompanySchema = CompanySchema.pick({
  name: true,
}).extend({ panCard: panInput });

export type CreateOrUpdateCompany = z.infer<typeof CreateOrUpdateCompanySchema>;

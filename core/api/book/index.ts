"use client";

import { boolean, date, number, optionalString, string } from "@/schema-utils";

import z from "zod";

export const BookCommonData = z.object({
  lastTransactionDate: date.optional(),
  transactionCount: number,
  transactions: z.array(z.any()),
  balance: number,

  open: boolean,
  openDate: date,
  closeDate: date.optional(),

  locked: boolean,

  id: string,
  name: string,
  description: optionalString,
  group: string,
});

export type BookCommonData = z.infer<typeof BookCommonData>;

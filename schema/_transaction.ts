"use client";

import {
  date,
  number,
  optionalNumber,
  optionalString,
  string,
} from "@/schema-utils";
import z from "zod";

export const TransactionTypeSchema = z.enum(["CR", "DR"]);

export type TransactionType = z.infer<typeof TransactionTypeSchema>;

export const TransactionTypeOptions: TransactionType[] = ["CR", "DR"];

export const TransactionSchema = z.object({
  id: number,
  companyId: string,
  companyFYId: string,
  userId: string,

  date: date,
  amount: number,
  particular: optionalString,
  type: TransactionTypeSchema,

  primaryBook: number,
  primaryBookType: z.enum(["Account", "Ledger"]),
  primaryTransactionRef: optionalString,

  secondaryBook: optionalNumber,
  secondaryBookType: z.enum(["Account", "Ledger"]).optional(),
  secondaryTransactioNRef: optionalString,
});

export type Transaction = z.infer<typeof TransactionSchema>;

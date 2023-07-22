"use client";

import { optionalNumber, optionalString } from "@/schema-utils";
import z from "zod";
import { BaseBookSchema } from "../base";

export const LedgerSubCategorySchema = z.enum(["Volatile Ledger", "Ledger"]);

export const LedgerSubCategoryOptions = ["Volatile Ledger", "Ledger"];

export type LedgerSubCategory = z.infer<typeof LedgerSubCategorySchema>;

export const LedgerSchema = BaseBookSchema.extend({
  subCategory: LedgerSubCategorySchema,
  linkedAccount: optionalString,
  type: z.literal("Ledger"),
});

export type LedgerBook = z.infer<typeof LedgerSchema>;

export const NewLedgerSchema = LedgerSchema.omit({
  balance: true,
  closeDate: true,
  id: true,
  locked: true,
  open: true,
  recordType: true,
  transactionCount: true,
  transactions: true,
  type: true,
}).extend({
  openParticular: optionalString,
  openBalance: optionalNumber,
});

export type NewLedger = z.infer<typeof NewLedgerSchema>;

export const UpdateLedgerSchema = LedgerSchema.pick({
  capital: true,
  group: true,
  name: true,
});

export type UpdateLedger = z.infer<typeof LedgerSubCategorySchema>;

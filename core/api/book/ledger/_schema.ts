"use client";

import { optionalString, string } from "@/schema-utils";
import z from "zod";
import { BaseBookSchema } from "../base";

export const LedgerSchema = BaseBookSchema.extend({
  linkedAccount: optionalString,
  type: z.literal("Ledger"),
});

export type LedgerBook = z.infer<typeof LedgerSchema>;

export const NewLedgerSchema = LedgerSchema.pick({
  name: true,
  group: true,
  linkedAccount: true,
}).extend({ group: string });

export type NewLedger = z.infer<typeof NewLedgerSchema>;

export const UpdateLedgerSchema = LedgerSchema.pick({
  group: true,
  name: true,
});

export type UpdateLedger = z.infer<typeof UpdateLedgerSchema>;

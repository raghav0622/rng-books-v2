"use client";

import { date, numberPositive, optionalString, string } from "@/schema-utils";
import z from "zod";

export const TransactionTypeSchema = z.enum(["CR", "DR"]);

export type TransactionType = z.infer<typeof TransactionTypeSchema>;

export const TransactionTypeOptions: TransactionType[] = ["CR", "DR"];

export const TransactionSchema = z.object({
  id: string,

  date: date,
  amount: numberPositive,
  particular: optionalString,
  type: TransactionTypeSchema,

  primaryBook: string,
  primaryBookType: z.enum(["Account", "Ledger"]),
  primaryTransactionRef: optionalString,

  secondaryBook: optionalString,
  secondaryBookType: z.enum(["Account", "Ledger"]).optional(),
  secondaryTransactionRef: optionalString,
});

export type Transaction = z.infer<typeof TransactionSchema>;
export type TransactionWithoutId = Omit<Transaction, "id">;

export const OpenTransactionSchema = TransactionSchema.pick({
  amount: true,
  date: true,
  particular: true,
  type: true,
});

export type OpeningTransactionPayload = z.infer<typeof OpenTransactionSchema>;

export const AddTransactionSchema = TransactionSchema.omit({
  id: true,

  primaryBookType: true,
  secondaryBookType: true,
  userId: true,
});

export type AddTransaction = z.infer<typeof AddTransactionSchema>;

export const UpdateTranasctionSchema = TransactionSchema.pick({
  amount: true,
  date: true,
  particular: true,
  secondaryBook: true,
});

export type UpdateTranasction = z.infer<typeof UpdateTranasctionSchema>;

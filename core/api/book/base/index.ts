"use client";

import { boolean, date, number, optionalString, string } from "@/schema-utils";
import z from "zod";
import { TransactionSchema } from "../../transaction";

export const BookTransactionSchema = TransactionSchema.extend({
  order: number,
  prevBalance: number,
  nextBalance: number,
});

export type BookTransaction = z.infer<typeof BookTransactionSchema>;

export const BaseBookSchema = z.object({
  id: string,
  type: z.enum(["Account", "Ledger"]),

  name: string,

  open: boolean,
  openDate: date,
  closeDate: date.optional(),
  locked: boolean,

  transactionCount: number,
  transactions: z.array(BookTransactionSchema),
  balance: number,

  group: optionalString,
  capital: boolean,

  recordType: z.literal("book"),
});

export type BaseBook = z.infer<typeof BaseBookSchema>;

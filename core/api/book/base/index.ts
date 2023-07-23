"use client";

import { boolean, date, number } from "@/schema-utils";
import z from "zod";
import { BaseBookAndGroupSchema } from "../../common";
import { TransactionSchema } from "../../transaction";

export const BookTransactionSchema = TransactionSchema.extend({
  order: number,
  prevBalance: number,
  nextBalance: number,
});

export type BookTransaction = z.infer<typeof BookTransactionSchema>;

export const BaseBookSchema = BaseBookAndGroupSchema.extend({
  open: boolean,
  openDate: date,
  closeDate: date.optional(),
  locked: boolean,

  transactionCount: number,
  transactions: z.array(BookTransactionSchema),

  recordType: z.literal("book"),
}).omit({
  primary: true,
});

export type BaseBook = z.infer<typeof BaseBookSchema>;

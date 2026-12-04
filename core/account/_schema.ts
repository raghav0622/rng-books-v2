import {
  boolean,
  date,
  number,
  optionalNumber,
  optionalString,
  string,
} from "@/schema-utils";

import z from "zod";

/** Parent group id — user-created groups only; no built-in account types. */
export const AccountBookSchema = z.object({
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

  recordType: z.literal("account-book"),
  accountNumber: optionalString,
  ifscCode: optionalString,
  group: string,
});

export type AccountBook = z.infer<typeof AccountBookSchema>;

export const NewAccountBookSchema = AccountBookSchema.pick({
  name: true,
  group: true,
}).extend({
  accountNumber: optionalString,
  ifscCode: optionalString,
  description: optionalString,
  openDate: date.optional(),
  openParticular: optionalString,
  openBalance: optionalNumber,
});

export type NewAccountBookPayload = z.infer<typeof NewAccountBookSchema>;

export const UpdateAccountBookSchema = AccountBookSchema.pick({
  name: true,
  description: true,

  accountNumber: true,
  ifscCode: true,
}).partial();

export type UpdateAccountBookPayload = z.infer<typeof UpdateAccountBookSchema>;

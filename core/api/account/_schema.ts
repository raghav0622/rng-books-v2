import {
  boolean,
  date,
  number,
  optionalNumber,
  optionalString,
  string,
} from "@/schema-utils";

import z from "zod";

export const AccountGroupOptionSchema = z.enum([
  "Saving Account",
  "Overdraft Account",
  "Fixed Deposit",
  "Other Bank Account",
  "Fixed Asset",
  "Other Account",
]);

export type AccountGroupOptions = z.infer<typeof AccountGroupOptionSchema>;

export const accountGroupOptions: AccountGroupOptions[] = [
  "Saving Account",
  "Overdraft Account",
  "Fixed Deposit",
  "Other Bank Account",
  "Fixed Asset",
  "Other Account",
];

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
  group: AccountGroupOptionSchema,
});

export type AccountBook = z.infer<typeof AccountBookSchema>;

export const NewAccountBookSchema = AccountBookSchema.pick({
  accountNumber: true,
  ifscCode: true,
  name: true,
  openDate: true,
  group: true,
  description: true,
}).extend({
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

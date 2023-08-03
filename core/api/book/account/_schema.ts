"use client";

import { optionalNumber, optionalString } from "@/schema-utils";
import z from "zod";
import { BaseBookSchema } from "../base";

export const AccountSubCategoryOptions: Array<AccountSubCategory> = [
  "Cash",
  "Savings Account",
  "Overdraft Account",
  "Fixed Deposit",
  "Fixed Asset",
  "PPF Account",
  "Other Accounts",
];

export const AccountSubCategorySchema = z.enum([
  "Savings Account",
  "Overdraft Account",
  "Fixed Deposit",
  "Fixed Asset",
  "Cash",
  "PPF Account",
  "Other Accounts",
]);

export type AccountSubCategory = z.infer<typeof AccountSubCategorySchema>;

export const AccountSchema = BaseBookSchema.omit({
  type: true,
}).extend({
  type: z.literal("Account"),
  subCategory: AccountSubCategorySchema,
  accountNumber: optionalString,
  ifscCode: optionalString,
  linkedIntLedger: optionalString,
  linkedDepriciationLedger: optionalString,
});

export type AccountBook = z.infer<typeof AccountSchema>;

export const NewAccountSchema = AccountSchema.pick({
  accountNumber: true,
  ifscCode: true,
  name: true,
  openDate: true,
  subCategory: true,
}).extend({
  openParticular: optionalString,
  openBalance: optionalNumber,
});

export type NewAccount = z.infer<typeof NewAccountSchema>;

export const UpdateAccountDataSchema = AccountSchema.pick({
  name: true,
  accountNumber: true,
  ifscCode: true,
});

export type UpdateAccountData = z.infer<typeof UpdateAccountDataSchema>;

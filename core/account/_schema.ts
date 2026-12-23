import {
  boolean,
  date,
  number,
  optionalNumber,
  optionalString,
  string,
} from "@/schema-utils";

import z from "zod";
import { IFSC_ERROR, IFSC_PATTERN, normalizeIfsc } from "../utils/ifsc";

/** IFSC typed in a form: spaces dropped, upper-cased, and checked when filled in. */
export const ifscInput = z
  .preprocess(normalizeIfsc, optionalString)
  .refine((value) => !value || IFSC_PATTERN.test(value), IFSC_ERROR);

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
  /** Changes with every change to the entries, so a copy kept on the device can be told old from new. */
  entriesStamp: z.string().optional(),
  accountNumber: optionalString,
  ifscCode: optionalString,
  /** Party's mobile, saved earlier. Not shown any more, only kept. */
  phone: optionalString,
  group: string,
});

export type AccountBook = z.infer<typeof AccountBookSchema>;

export const NewAccountBookSchema = AccountBookSchema.pick({
  name: true,
  group: true,
}).extend({
  accountNumber: optionalString,
  ifscCode: ifscInput,
  description: optionalString,
  openDate: date.optional(),
  openParticular: optionalString,
  openBalance: optionalNumber,
  /** CR: the opening balance adds to the book; DR: it takes away. */
  openSide: z.enum(["CR", "DR"]).nullish(),
});

export type NewAccountBookPayload = z.infer<typeof NewAccountBookSchema>;

export const UpdateAccountBookSchema = AccountBookSchema.pick({
  name: true,
  group: true,
  description: true,

  accountNumber: true,
  ifscCode: true,
  phone: true,
})
  .partial()
  .extend({ ifscCode: ifscInput });

export type UpdateAccountBookPayload = z.infer<typeof UpdateAccountBookSchema>;

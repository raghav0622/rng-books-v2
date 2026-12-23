"use client";

import z from "zod";

import { boolean, date, number, string } from "@/schema-utils";
import { AccountBookSchema } from "../account/_schema";
import { GroupSchema } from "../group/_schema";
import { LedgerBookSchema } from "../ledger/_schema";
import { VoucherSchema } from "../voucher/_schema";
// import { AccountSchema, LedgerSchema } from "../book";
// import { GroupSchema } from "../group";

export const FYSchema = z.object({
  // static data
  id: string,
  companyId: string,
  userId: string,

  name: string,

  fyStart: date,
  fyEnd: date,

  locked: boolean.optional(),
  /** "Fine" ticks and comments on the lines of Check books. */
  checkNotes: z
    .array(z.object({ id: string, sign: z.string(), fine: boolean, comment: string.optional(), at: number }))
    .optional(),

  /** The last entries deleted by hand, newest first. */
  deletedEntries: z.array(z.object({ at: date, voucher: VoucherSchema })).optional(),

  capitalBackForward: number,

  // dynamic data

  capitalCarryFoward: number,
  // capitalWatch: z.array(LedgerSchema.or(GroupSchema)),

  accountsIds: z.array(string),
  accounts: z.array(AccountBookSchema),

  ledgersIds: z.array(string),
  ledgers: z.array(LedgerBookSchema),

  groupIds: z.array(string),
  groups: z.array(GroupSchema),

  transactionIds: z.array(string),
  transactions: z.array(VoucherSchema),
});

export type FY = z.infer<typeof FYSchema>;

export const CreateFYSchema = FYSchema.pick({
  capitalBackForward: true,
}).extend({
  startYear: number.refine((v) => v > 1999 && v < 2100, {
    message: "Invalid year!",
  }),
});

export type CreateFYPayload = z.infer<typeof CreateFYSchema>;

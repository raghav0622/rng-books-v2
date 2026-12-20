import {
  date,
  number,
  numberPositive,
  optionalString,
  string,
} from "@/schema-utils";

import z from "zod";
import { AccountBookSchema } from "../account/_schema";
import { LedgerBookSchema } from "../ledger/_schema";

export const bookType = z.enum(["account-book", "ledger-book"]);
export const specialBookType = z.enum(["account-book", "ledger-book", "capital"]);

export const transacionCategory = z.enum(["open", "close", "carry", "simple"]);

export type BookType = z.infer<typeof bookType>;
export type SpecialBookType = z.infer<typeof specialBookType>;

/** A bill or receipt kept in Firebase Storage; only its address lives on the entry. */
export const BillSchema = z.object({
  path: string,
  name: string,
  size: number,
  contentType: string,
});

export type Bill = z.infer<typeof BillSchema>;

const baseVoucher = z.object({
  id: string,
  date: date,
  amount: numberPositive,
  particular: optionalString,
  type: z.enum(["CR", "DR"]),

  primaryBook: string,
  bills: z.array(BillSchema).nullable().optional(),
});

const SimpeVoucherSchema = baseVoucher.extend({
  transacionCategory: z.literal("simple"),
  primaryBookType: bookType,
  secondaryBook: string,
  secondaryBookType: bookType,
});
export type SimpleVoucher = z.infer<typeof SimpeVoucherSchema>;

const SpecialVoucherSchema = baseVoucher.extend({
  transacionCategory: z.enum(["open", "close", "carry"]),
  primaryBookType: specialBookType,
  secondaryBook: z.literal(undefined),
  secondaryBookType: z.literal(undefined),
  particular: string,
});

export type SpecialVoucher = z.infer<typeof SpecialVoucherSchema>;

export const VoucherSchema = SimpeVoucherSchema.or(SpecialVoucherSchema);

export type Voucher = z.infer<typeof VoucherSchema>;

export const BookEntrySchema = VoucherSchema.and(
  z.object({
    prevBalance: number,
    nextBalance: number,
    serial: number,
  })
);

export type BookEntry = z.infer<typeof BookEntrySchema>;

export const BookSchema = AccountBookSchema.or(LedgerBookSchema);
export type Book = z.infer<typeof BookSchema>;

export const NewSimpleVoucherSchema = SimpeVoucherSchema.omit({
  id: true,
  bills: true,
  transacionCategory: true,
});

export type NewSimpleVoucerPayload = z.infer<typeof NewSimpleVoucherSchema>;

export const NewSpecialVoucherSchema = SpecialVoucherSchema.omit({
  id: true,
});

export type NewSpecialVoucerPayload = z.infer<typeof NewSpecialVoucherSchema>;

export const UpdateSimpleVoucherSchema = SimpeVoucherSchema.pick({
  amount: true,
  date: true,
  particular: true,
  secondaryBook: true,
  type: true,
  secondaryBookType: true,
}).merge(
  // Optional: move the entry to another primary book as well.
  SimpeVoucherSchema.pick({ primaryBook: true, primaryBookType: true }).partial()
);

export type UpdateSimpleVoucher = z.infer<typeof UpdateSimpleVoucherSchema>;

export const UpdateSpecialVoucherSchema = SpecialVoucherSchema.pick({
  amount: true,
  date: true,
  particular: true,
  type: true,
});

export type UpdateSpecialVoucher = z.infer<typeof UpdateSpecialVoucherSchema>;

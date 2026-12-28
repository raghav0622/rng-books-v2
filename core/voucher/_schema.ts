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

/** How an entry looked before one edit; kept on the voucher only, last 10. */
export const EntryChangeSchema = z.object({
  at: date,
  amount: number,
  date: date,
  type: z.enum(["CR", "DR"]),
  particular: optionalString,
  reference: optionalString,
  primaryBook: optionalString,
  secondaryBook: optionalString,
});

export type EntryChange = z.infer<typeof EntryChangeSchema>;

/** The entry of the same payment in another company's books (twin.ts). */
export const TwinSchema = z.object({ year: string, id: string });
export type Twin = z.infer<typeof TwinSchema>;

const baseVoucher = z.object({
  id: string,
  date: date,
  amount: numberPositive,
  particular: optionalString,
  type: z.enum(["CR", "DR"]),
  /** Cheque number, UPI or NEFT reference. */
  reference: optionalString,
  /** The same on every entry of one payment that went to several books (split.ts). */
  split: optionalString,
  twin: TwinSchema.nullable().optional(),

  primaryBook: string,
  bills: z.array(BillSchema).nullable().optional(),
  history: z.array(EntryChangeSchema).optional(),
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
  history: true,
  transacionCategory: true,
});

export type NewSimpleVoucerPayload = z.infer<typeof NewSimpleVoucherSchema>;

export const NewSpecialVoucherSchema = SpecialVoucherSchema.omit({
  id: true,
  history: true,
});

export type NewSpecialVoucerPayload = z.infer<typeof NewSpecialVoucherSchema>;

export const UpdateSimpleVoucherSchema = SimpeVoucherSchema.pick({
  amount: true,
  date: true,
  particular: true,
  reference: true,
  secondaryBook: true,
  type: true,
  secondaryBookType: true,
}).merge(
  // Optional: move the entry to another primary book as well, into or out of a split payment, or tie it to another company's.
  SimpeVoucherSchema.pick({ primaryBook: true, primaryBookType: true, split: true, twin: true }).partial()
);

export type UpdateSimpleVoucher = z.infer<typeof UpdateSimpleVoucherSchema>;

export const UpdateSpecialVoucherSchema = SpecialVoucherSchema.pick({
  amount: true,
  date: true,
  particular: true,
  type: true,
});

export type UpdateSpecialVoucher = z.infer<typeof UpdateSpecialVoucherSchema>;

import {
  date,
  number,
  numberPositive,
  optionalString,
  string,
} from "@/schema-utils";

import z from "zod";
import { AccountBookSchema } from "../account";
import { LedgerBookSchema } from "../ledger";

export const bookType = z.enum(["account-book", "ledger-book"]);

export const transacionCategory = z.enum(["open", "close", "carry", "simple"]);

export type BookType = z.infer<typeof bookType>;

const baseVoucher = z.object({
  id: string,
  date: date,
  amount: numberPositive,
  particular: optionalString,
  type: z.enum(["CR", "DR"]),

  primaryBook: string,
  primaryBookType: bookType,
});

const SimpeVoucherSchema = baseVoucher.extend({
  transacionCategory: z.literal("simple"),
  secondaryBook: string,
  secondaryBookType: bookType,
});
export type SimpleVoucher = z.infer<typeof SimpeVoucherSchema>;

const SpecialVoucherSchema = baseVoucher.extend({
  transacionCategory: z.enum(["open", "close", "carry"]),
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

export const NewSimpleVoucherSchema = SimpeVoucherSchema.omit({
  id: true,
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
});

export type UpdateSimpleVoucher = z.infer<typeof UpdateSimpleVoucherSchema>;

export const UpdateSpecialVoucherSchema = SpecialVoucherSchema.pick({
  amount: true,
  date: true,
  particular: true,
  type: true,
});

export type UpdateSpecialVoucher = z.infer<typeof UpdateSpecialVoucherSchema>;

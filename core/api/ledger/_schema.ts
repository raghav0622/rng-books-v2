import z from "zod";
import { BookCommonData } from "../book";

export const LedgerBookSchema = BookCommonData.omit({
  open: true,
  openDate: true,
  closeDate: true,
}).extend({
  recordType: z.literal("ledger-book"),
});

export type LedgerBook = z.infer<typeof LedgerBookSchema>;

export const NewLedgerBookSchema = LedgerBookSchema.pick({
  name: true,
  group: true,
  description: true,
});

export type NewLedgerBookPayload = z.infer<typeof NewLedgerBookSchema>;

export const UpdateLedgerBookSchema = LedgerBookSchema.pick({
  name: true,
  description: true,
  group: true,
}).partial();

export type UpdateLedgerBookPayload = z.infer<typeof UpdateLedgerBookSchema>;

import { boolean, date, number, optionalString, string } from "@/schema-utils";
import z from "zod";

export const LedgerBookSchema = z.object({
  lastTransactionDate: date.optional(),
  transactionCount: number,
  transactions: z.array(z.any()),

  balance: number,

  locked: boolean,

  id: string,
  name: string,
  description: optionalString,
  group: string,

  recordType: z.literal("ledger-book"),
  /** Changes with every change to the entries, so a copy kept on the device can be told old from new. */
  entriesStamp: z.string().optional(),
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

import z from "zod";

import { boolean, date, number, string } from "@/schema-utils";
import { BookSchema } from "./_book";
import { GroupSchema } from "./_group";
import { TransactionSchema } from "./_transaction";

export const FYSchema = z.object({
  id: string,
  companyId: string,
  userId: string,
  order: number,
  finalizedAndLocked: boolean,

  name: string,

  fyStart: date,
  fyEnd: date,

  bookIds: z.array(number),
  books: z.array(BookSchema),

  transactionIds: z.array(number),
  transactions: z.array(TransactionSchema),

  groups: z.array(GroupSchema),
});

export type FY = z.infer<typeof FYSchema>;

export const InitiateFYSchema = z.object({
  startYear: number.refine((v) => v > 1999 && v < 2100, {
    message: "Invalid year!",
  }),
});

export type InitiateFY = z.infer<typeof InitiateFYSchema>;

import z from "zod";

import { boolean, date, number, string } from "@/schema-utils";
import { BookSchema } from "./_book";
import { GroupSchema } from "./_group";

export const FYSchema = z.object({
  id: string,
  companyId: string,
  userId: string,
  order: number,
  finalizedAndLocked: boolean,

  name: string,

  fyStart: date,
  fyEnd: date,

  books: z.array(BookSchema),
  groups: z.array(GroupSchema),
});

export type FY = z.infer<typeof FYSchema>;

export const InitiateFYSchema = z.object({
  startYear: number.refine((v) => v > 1999 && v < 2100, {
    message: "Invalid year!",
  }),
});

export type InitiateFY = z.infer<typeof InitiateFYSchema>;

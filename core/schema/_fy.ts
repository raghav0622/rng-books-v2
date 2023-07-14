import z from "zod";

import { boolean, date, number, string } from "@/schema-utils";

export const FYSchema = z.object({
  id: string,
  companyId: string,
  userId: string,
  order: number,
  finalizedAndLocked: boolean,

  name: string,

  fyStart: date,
  fyEnd: date,
});

export type FY = z.infer<typeof FYSchema>;

export const InitiateFYSchema = z.object({
  startYear: number.refine((v) => v > 1999 && v < 2100, {
    message: "Invalid year!",
  }),
});

export type InitiateFY = z.infer<typeof InitiateFYSchema>;

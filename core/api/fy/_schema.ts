"use client";

import z from "zod";

import { boolean, date, number, string } from "@/schema-utils";
import { BookSchema } from "../book/_schema";
import { CapitalSchema } from "../capital/_schema";
import { GroupSchema } from "../group/_schema";
import { TransactionSchema } from "../transaction/_schema";

export const FYSchema = z.object({
  id: string,
  companyId: string,
  userId: string,
  order: number,
  finalizedAndLocked: boolean,

  name: string,

  fyStart: date,
  fyEnd: date,

  capital: CapitalSchema,

  bookIds: z.array(string),
  books: z.array(BookSchema),

  transactionIds: z.array(string),
  transactions: z.array(TransactionSchema),

  groupIds: z.array(string),
  groups: z.array(GroupSchema),
});

export type FY = z.infer<typeof FYSchema>;

export const InitiateFYSchema = z.object({
  startYear: number.refine((v) => v > 1999 && v < 2100, {
    message: "Invalid year!",
  }),
  capitalBackForward: number,
});

export type InitiateFY = z.infer<typeof InitiateFYSchema>;

"use client";

import { number, numberPositive } from "@/schema-utils";
import z from "zod";

export const CapitalSchema = z.object({
  backForward: numberPositive,
  carryForward: number,
  watch: z.array(z.any()),
});

export type Capital = z.infer<typeof CapitalSchema>;

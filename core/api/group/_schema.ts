"use client";

import { boolean, number, string } from "@/schema-utils";
import z from "zod";

export const GroupSchema = z.object({
  id: string,
  recordType: z.literal("group"),

  name: string,
  editable: boolean,
  summarize: boolean,

  balance: number,
  watch: z.array(z.any()),

  type: z.enum(["Account", "Ledger"]),
  group: string,
});

export type Group = z.infer<typeof GroupSchema>;

export const CreateGroupSchema = GroupSchema.pick({
  name: true,
  summarize: true,
}).extend({ group: string });

export type CreateGroupPayload = z.infer<typeof CreateGroupSchema>;

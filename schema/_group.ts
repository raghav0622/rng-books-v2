"use client";

import z from "zod";
import {
  BaseBookAndGroupSchema,
  WatchBookOrGroupSchema,
} from "./_baseBook&Group";

export const GroupSchema = BaseBookAndGroupSchema.extend({
  watch: z.array(WatchBookOrGroupSchema),
  recordType: z.literal("group"),
});

export type Group = z.infer<typeof GroupSchema>;

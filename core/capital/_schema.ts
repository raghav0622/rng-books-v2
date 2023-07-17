import { number } from "@/schema-utils";
import z from "zod";
import { WatchBookOrGroupSchema } from "../common";

export const CapitalSchema = z.object({
  backForward: number,
  carryForward: number,
  watch: z.array(WatchBookOrGroupSchema),
});

export type Capital = z.infer<typeof CapitalSchema>;

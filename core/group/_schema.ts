import { boolean, number, optionalString, string } from "@/schema-utils";
import z from "zod";
import { AccountBook } from "../account";
import { LedgerBook } from "../ledger";

export const WatchSchema = z.object({
  id: string,
  name: string,
  recordType: z.enum(["account-book", "group", "ledger-book"]),
  group: string,
  balance: number,
});

export type GroupsWatch = z.infer<typeof WatchSchema>;

export const createWatch = (
  watch: GroupsWatch | AccountBook | LedgerBook | Group
) => {
  const { balance, group, id, name, recordType } = watch;

  return {
    recordType,
    id,
    name,
    balance,
    group,
  } as GroupsWatch;
};

export const GroupSchema = z.object({
  id: string,
  recordType: z.literal("group"),

  name: string,
  description: optionalString,
  editable: boolean,
  summarize: boolean,

  balance: number,
  watch: z.array(WatchSchema),

  type: z.enum(["Account", "Ledger"]),
  group: string,
});

export type Group = z.infer<typeof GroupSchema>;

export type GroupWatch = Pick<Group, "balance" | "watch">;

export const CreateGroupSchema = GroupSchema.pick({
  name: true,
  summarize: true,
  description: true,
  group: true,
  type: true,
});

export type CreateGroupPayload = z.infer<typeof CreateGroupSchema>;

export const UpdateGroupSchema = GroupSchema.pick({
  name: true,
  description: true,
  group: true,
  summarize: true,
});

export type UpdateGroupPayload = z.infer<typeof UpdateGroupSchema>;

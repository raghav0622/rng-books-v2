import { boolean, number, optionalString, string } from "@/schema-utils";
import z from "zod";
import { AccountBook } from "../account/_schema";
import { LedgerBook } from "../ledger/_schema";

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

/** Only built-in statement roots — everything else is user-editable. */
export const BALANCE_SHEET_GROUP_ID = "balance-sheet";
export const CAPITAL_ACCOUNT_GROUP_ID = "capital-account";

export function isBuiltinGroupId(id: string) {
  return id === BALANCE_SHEET_GROUP_ID || id === CAPITAL_ACCOUNT_GROUP_ID;
}

export function builtinGroupIdForType(type: Group["type"]) {
  return type === "Account" ? BALANCE_SHEET_GROUP_ID : CAPITAL_ACCOUNT_GROUP_ID;
}

export function makeBuiltinGroups(): Group[] {
  return [
    {
      id: BALANCE_SHEET_GROUP_ID,
      name: "Balance Sheet",
      recordType: "group",
      description: undefined,
      editable: false,
      summarize: false,
      balance: 0,
      type: "Account",
      group: "",
      watch: [],
    },
    {
      id: CAPITAL_ACCOUNT_GROUP_ID,
      name: "Capital A/c",
      recordType: "group",
      description: undefined,
      editable: false,
      summarize: false,
      balance: 0,
      type: "Ledger",
      group: "",
      watch: [],
    },
  ];
}

/** Ensure the two builtins exist; mark only them non-editable; fix orphan parents. */
export function normalizeGroups(groups: Group[]): Group[] {
  const byId = new Map<string, Group>();

  for (const group of groups) {
    if (isBuiltinGroupId(group.id)) {
      const builtin = makeBuiltinGroups().find((item) => item.id === group.id)!;
      byId.set(group.id, {
        ...group,
        ...builtin,
        watch: group.watch || [],
        balance: group.balance || 0,
      });
      continue;
    }

    let parent = group.group;
    if (
      group.type === "Ledger" &&
      (parent === BALANCE_SHEET_GROUP_ID ||
        parent === "" ||
        parent === group.id)
    ) {
      parent = CAPITAL_ACCOUNT_GROUP_ID;
    }
    if (
      group.type === "Account" &&
      (parent === CAPITAL_ACCOUNT_GROUP_ID ||
        parent === "" ||
        parent === group.id)
    ) {
      parent = BALANCE_SHEET_GROUP_ID;
    }

    byId.set(group.id, {
      ...group,
      group: parent,
      editable: true,
    });
  }

  for (const builtin of makeBuiltinGroups()) {
    if (!byId.has(builtin.id)) {
      byId.set(builtin.id, builtin);
    }
  }

  return Array.from(byId.values());
}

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

export function rootGroups(groups: Group[]) {
  const ids = new Set(groups.map((group) => group.id));
  return groups.filter((group) => !ids.has(group.group));
}

export function statementWatch(
  groups: Group[],
  builtinId: typeof BALANCE_SHEET_GROUP_ID | typeof CAPITAL_ACCOUNT_GROUP_ID
): Array<Group | AccountBook | LedgerBook> {
  const builtin = groups.find((group) => group.id === builtinId);
  if (builtin) {
    // Runtime watch mixes full child groups + book stubs (see GroupSelectorFamily).
    return (builtin.watch || []) as Array<Group | AccountBook | LedgerBook>;
  }
  const type = builtinId === BALANCE_SHEET_GROUP_ID ? "Account" : "Ledger";
  return rootGroups(groups.filter((group) => group.type === type));
}

export function groupContains(group: Group, id: string): boolean {
  if (group.id === id) {
    return true;
  }
  return group.watch.some(
    (entry) =>
      entry.recordType === "group" && groupContains(entry as Group, id)
  );
}

export function countBooks(group: Group): number {
  return group.watch.reduce((count, entry) => {
    if (entry.recordType === "group") {
      return count + countBooks(entry as Group);
    }
    return count + 1;
  }, 0);
}

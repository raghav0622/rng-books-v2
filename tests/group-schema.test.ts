import { describe, expect, it } from "vitest";
import type { Group } from "@/core/group/_schema";
import {
  BALANCE_SHEET_GROUP_ID,
  CAPITAL_ACCOUNT_GROUP_ID,
  countBooks,
  groupContains,
  makeBuiltinGroups,
} from "@/core/group/_schema";

describe("group schema helpers", () => {
  it("countBooks walks nested watch trees", () => {
    const child: Group = {
      id: "child",
      name: "Child",
      recordType: "group",
      editable: true,
      summarize: false,
      balance: 0,
      type: "Account",
      group: BALANCE_SHEET_GROUP_ID,
      watch: [
        {
          id: "b1",
          name: "Cash",
          recordType: "account-book",
          balance: 1,
          group: "child",
        } as Group["watch"][number],
      ],
    };
    const root = makeBuiltinGroups().find((group) => group.id === BALANCE_SHEET_GROUP_ID)!;
    const tree = { ...root, watch: [child] };
    expect(countBooks(tree)).toBe(1);
  });

  it("groupContains finds descendants by id", () => {
    const child: Group = {
      id: "child",
      name: "Child",
      recordType: "group",
      editable: true,
      summarize: false,
      balance: 0,
      type: "Ledger",
      group: CAPITAL_ACCOUNT_GROUP_ID,
      watch: [],
    };
    const root = makeBuiltinGroups().find((group) => group.id === CAPITAL_ACCOUNT_GROUP_ID)!;
    const tree = { ...root, watch: [child] };
    expect(groupContains(tree, "child")).toBe(true);
    expect(groupContains(tree, "missing")).toBe(false);
  });
});
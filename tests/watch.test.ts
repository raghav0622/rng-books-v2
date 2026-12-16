import { describe, expect, it } from "vitest";
import type { AccountBook } from "@/core/account/_schema";
import type { Group } from "@/core/group/_schema";
import {
  BALANCE_SHEET_GROUP_ID,
  CAPITAL_ACCOUNT_GROUP_ID,
  makeBuiltinGroups,
} from "@/core/group/_schema";
import type { LedgerBook } from "@/core/ledger/_schema";
import { capitalCarryForward, decorateGroups } from "@/core/year/watch";
import { emptyYearData } from "./helpers/yearFixture";

function account(id: string, balance: number, group: string): AccountBook {
  return {
    id,
    name: id,
    group,
    balance,
    locked: false,
    recordType: "account-book",
    transactionCount: 0,
    transactions: [],
    open: true,
    openDate: new Date(2024, 3, 1),
  };
}

function ledger(id: string, balance: number, group: string): LedgerBook {
  return {
    id,
    name: id,
    group,
    balance,
    locked: false,
    recordType: "ledger-book",
    transactionCount: 0,
    transactions: [],
  };
}

describe("watch", () => {
  it("capitalCarryForward = capitalBackForward + sum of ledger balances", () => {
    const data = emptyYearData({ capitalBackForward: 500 });
    data.ledgers = {
      l1: ledger("l1", 100, CAPITAL_ACCOUNT_GROUP_ID),
      l2: ledger("l2", -30, CAPITAL_ACCOUNT_GROUP_ID),
    };
    expect(capitalCarryForward(data)).toBe(570);
  });

  it("decorateGroups rolls book balances into parents without double-counting", () => {
    const builtins = makeBuiltinGroups();
    const child: Group = {
      id: "g-child",
      name: "Bank",
      recordType: "group",
      editable: true,
      summarize: false,
      balance: 0,
      type: "Account",
      group: BALANCE_SHEET_GROUP_ID,
      watch: [],
    };
    const groups = [...builtins, child];
    const accounts = [account("a1", 100, "g-child"), account("a2", 50, "g-child")];
    const decorated = decorateGroups(groups, accounts, []);

    const childGroup = decorated.find((group) => group.id === "g-child");
    const root = decorated.find((group) => group.id === BALANCE_SHEET_GROUP_ID);
    expect(childGroup?.balance).toBe(150);
    expect(root?.balance).toBe(150);
  });

  it("decorateGroups terminates on cyclic group.parent links", () => {
    const builtins = makeBuiltinGroups();
    const left: Group = {
      id: "cycle-a",
      name: "A",
      recordType: "group",
      editable: true,
      summarize: false,
      balance: 0,
      type: "Account",
      group: "cycle-b",
      watch: [],
    };
    const right: Group = {
      id: "cycle-b",
      name: "B",
      recordType: "group",
      editable: true,
      summarize: false,
      balance: 0,
      type: "Account",
      group: "cycle-a",
      watch: [],
    };
    const accounts = [account("a1", 75, "cycle-a")];
    expect(() => decorateGroups([...builtins, left, right], accounts, [])).not.toThrow();
    const decorated = decorateGroups([...builtins, left, right], accounts, []);
    const nodeA = decorated.find((group) => group.id === "cycle-a");
    expect(nodeA?.balance).toBe(75);
  });

  it("capitalCarryForward treats missing ledger balances as zero", () => {
    const data = emptyYearData({ capitalBackForward: 100 });
    data.ledgers = {
      l1: { ...ledger("l1", 0, CAPITAL_ACCOUNT_GROUP_ID), balance: undefined as unknown as number },
    };
    expect(capitalCarryForward(data)).toBe(100);
  });

  it("capitalCarryForward with no ledgers returns capitalBackForward only", () => {
    expect(capitalCarryForward(emptyYearData({ capitalBackForward: 0 }))).toBe(0);
    expect(capitalCarryForward(emptyYearData({ capitalBackForward: -200 }))).toBe(-200);
  });

  it("decorateGroups nests child groups under parents without double-counting books", () => {
    const builtins = makeBuiltinGroups();
    const nested: Group = {
      id: "g-nested",
      name: "Nested",
      recordType: "group",
      editable: true,
      summarize: true,
      balance: 0,
      type: "Account",
      group: BALANCE_SHEET_GROUP_ID,
      watch: [],
    };
    const leaf: Group = {
      id: "g-leaf",
      name: "Leaf",
      recordType: "group",
      editable: true,
      summarize: false,
      balance: 0,
      type: "Account",
      group: "g-nested",
      watch: [],
    };
    const accounts = [
      account("a1", 40, "g-leaf"),
      account("a2", 10, "g-leaf"),
    ];
    const decorated = decorateGroups([...builtins, nested, leaf], accounts, []);
    const root = decorated.find((group) => group.id === BALANCE_SHEET_GROUP_ID);
    const mid = decorated.find((group) => group.id === "g-nested");
    const bottom = decorated.find((group) => group.id === "g-leaf");
    expect(bottom?.balance).toBe(50);
    expect(mid?.balance).toBe(50);
    expect(root?.balance).toBe(50);
  });

  it("decorateGroups includes ledger books under capital groups", () => {
    const builtins = makeBuiltinGroups();
    const ledgers = [ledger("l1", 25, CAPITAL_ACCOUNT_GROUP_ID)];
    const decorated = decorateGroups(builtins, [], ledgers);
    const capital = decorated.find((group) => group.id === CAPITAL_ACCOUNT_GROUP_ID);
    expect(capital?.balance).toBe(25);
  });
});
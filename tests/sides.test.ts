import { describe, expect, it } from "vitest";
import type { Group } from "@/core/group/_schema";
import { hasBooksOnSide, onSide, sideTotal } from "@/core/report/sides";

const book = (id: string, balance: number) => ({ id, name: id, recordType: "account-book", balance }) as never;
const group = (id: string, watch: unknown[], balance = 0) =>
  ({ id, name: id, recordType: "group", balance, watch }) as unknown as Group;

describe("statement sides on Accounts / Ledgers pages", () => {
  it("zero counts as the positive side", () => {
    expect(onSide(0, "pos")).toBe(true);
    expect(onSide(0, "neg")).toBe(false);
    expect(onSide(-1, "neg")).toBe(true);
    expect(onSide(-1, undefined)).toBe(true);
  });

  it("adds books per side through nested groups", () => {
    const bank = group("Bank", [book("BOB", 100), book("OD", -40)]);
    const top = group("Balance Sheet", [bank, book("Cash", 10), book("Loan", -60)], 10);
    expect(sideTotal(top, "pos")).toBe(110);
    expect(sideTotal(top, "neg")).toBe(-100);
    // No side: the group's own balance.
    expect(sideTotal(top)).toBe(10);
  });

  it("knows when a side is empty", () => {
    const onlyAssets = group("BS", [group("Bank", [book("BOB", 5)]), group("Empty", [])]);
    expect(hasBooksOnSide(onlyAssets, "pos")).toBe(true);
    expect(hasBooksOnSide(onlyAssets, "neg")).toBe(false);
    expect(hasBooksOnSide(group("Empty", []), "pos")).toBe(false);
  });
});

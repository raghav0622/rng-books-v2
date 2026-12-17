import { describe, expect, it } from "vitest";
import { groupedSide, sectionLines, sectionRowCount } from "@/core/report/statementGroups";

const book = (name: string, balance: number) => ({ id: name, name, recordType: "account-book", balance }) as never;
const group = (name: string, watch: unknown[], summarize = false) =>
  ({ id: name, name, recordType: "group", balance: 0, summarize, watch }) as never;

// Balance Sheet like the user's: banks, an OD, an FD, and capital as a loose line.
const balanceSheet = [
  group("Bank Accounts", [book("PNB", 4757.41), book("BOB", 14107.43), book("IOB", 13630.47)]),
  group("Deposits (Asset)", [book("BOB FDR", 1501000)]),
  group("Bank OD A/c", [book("BOB OD177", 766.11), book("HDFC OD", -500)]),
  book("Capital A/c", -6677725.77),
];

describe("statement grouped by group", () => {
  it("puts each book under its group with that group's subtotal", () => {
    const cr = groupedSide(balanceSheet, "cr");
    expect(cr.map((s) => (s.type === "group" ? s.group.name : s.item.name))).toEqual([
      "Bank Accounts",
      "Bank OD A/c",
      "Deposits (Asset)",
    ]);
    const banks = cr[0];
    expect(banks.type === "group" && banks.items.map((i) => i.name)).toEqual(["BOB", "IOB", "PNB"]);
    expect(banks.type === "group" && banks.total).toBeCloseTo(32495.31, 2);
  });

  it("a group with books on both sides appears on both, each with only its side", () => {
    const dr = groupedSide(balanceSheet, "dr");
    const od = dr.find((s) => s.type === "group" && s.group.name === "Bank OD A/c");
    expect(od?.type === "group" && od.items.map((i) => i.name)).toEqual(["HDFC OD"]);
    expect(od?.type === "group" && od.total).toBe(-500);
    // Loose books come after the groups.
    expect(dr.at(-1)).toMatchObject({ type: "line" });
  });

  it("keeps totals the same as the flat list", () => {
    const cr = groupedSide(balanceSheet, "cr");
    const sum = sectionLines(cr).reduce((s, i) => s + i.balance, 0);
    expect(sum).toBeCloseTo(4757.41 + 14107.43 + 13630.47 + 1501000 + 766.11, 2);
    expect(sectionRowCount(cr)).toBe(3 + 5);
  });

  it("'one total line' groups stay one line, unless forced open", () => {
    const watch = [group("Funds", [book("PPF", 10), book("NPS", 5)], true)];
    expect(groupedSide(watch, "cr")).toEqual([{ type: "line", item: expect.objectContaining({ name: "Funds" }) }]);
    const forced = groupedSide(watch, "cr", true);
    expect(forced[0].type === "group" && forced[0].items.map((i) => i.name)).toEqual(["NPS", "PPF"]);
  });

  it("nested groups open into their top group; summarized sub-groups stay one line", () => {
    const watch = [group("Investments", [group("Shares", [book("TCS", 7)]), group("MF", [book("A", 1)], true), book("Gold", 3)])];
    const [inv] = groupedSide(watch, "cr");
    expect(inv.type === "group" && inv.items.map((i) => i.name)).toEqual(["MF", "Gold", "TCS"]);
  });

  it("skips groups with nothing on this side", () => {
    expect(groupedSide([group("Empty", []), group("Assets", [book("X", 1)])], "dr")).toEqual([]);
  });
});

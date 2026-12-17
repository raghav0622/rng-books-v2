import { describe, expect, it } from "vitest";
import { flatten, statementSides } from "@/core/report-pdf/statementLines";

const book = (name: string, balance: number) => ({ id: name, name, recordType: "account-book", balance }) as never;
const group = (name: string, watch: unknown[], summarize = false, balance = 0) =>
  ({ id: name, name, recordType: "group", balance, summarize, watch }) as never;

const labels = { crForwardLabel: "Surplus", drForwardLabel: "Short" };

describe("PDF T-statement lines", () => {
  it("opens normal groups, keeps 'one total line' groups whole", () => {
    const items = flatten([group("Bank", [book("BOB", 1), book("IOB", 2)]), group("FDs", [book("FD1", 9)], true, 9)]);
    expect(items.map((i: { name: string }) => i.name)).toEqual(["BOB", "IOB", "FDs"]);
  });

  it("assets above liabilities: Surplus on the liabilities side, totals equal", () => {
    const s = statementSides([book("BOB", 300), book("Loan", -100)], labels);
    expect(s.left.map((l) => l.name)).toEqual(["Loan", "Surplus"]);
    expect(s.left[1].balance).toBe(-200);
    expect(s.leftTotal).toBe(300);
    expect(s.rightTotal).toBe(300);
    expect(s.rows).toBe(2);
  });

  it("short of liabilities: Short on the assets side (the user's Balance Sheet)", () => {
    const s = statementSides(
      [book("BOB", 14107.43), book("BOB FDR", 1501000), book("Capital A/c", -6677725.77)],
      labels
    );
    const short = s.right.find((l) => l.name === "Short");
    expect(short?.balance).toBeCloseTo(5162618.34, 2);
    expect(s.leftTotal).toBeCloseTo(s.rightTotal, 2);
    expect(s.total).toBeCloseTo(6677725.77, 2);
  });

  it("balanced: no balancing line", () => {
    const s = statementSides([book("A", 50), book("B", -50)], labels);
    expect([...s.left, ...s.right].some((l) => l.name === "Surplus" || l.name === "Short")).toBe(false);
  });

  it("group summaries (net) never add a transfer line", () => {
    const s = statementSides([book("A", 70), book("B", -20)], { ...labels, net: true });
    expect(s.left.map((l) => l.name)).toEqual(["B"]);
    expect(s.difference).toBe(50);
    expect(s.leftTotal).toBe(20);
    expect(s.rightTotal).toBe(70);
  });

  it("extra lines (opening capital) join their side", () => {
    const s = statementSides([book("Salary", 100)], { ...labels, extra: [{ name: "Opening capital", balance: 400 }] });
    expect(s.right[0].name).toBe("Opening capital");
    expect(s.left.at(-1)).toMatchObject({ name: "Surplus", balance: -500, bold: true });
  });

  it("groups come before books, each alphabetical", () => {
    const s = statementSides([book("zeta", 1), group("Funds", [book("x", 1)], true, 1), book("Alpha", 1)], labels);
    expect(s.right.map((l) => l.name)).toEqual(["Funds", "Alpha", "zeta"]);
  });
});

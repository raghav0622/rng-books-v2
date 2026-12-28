import { describe, expect, it } from "vitest";
import { capitalSteps, statementSides } from "../core/report/statementSides";
import type { StatementItem } from "../core/report/statementGroups";

const book = (id: string, balance: number) => ({ id, name: id, balance, recordType: "ledger-book" }) as unknown as StatementItem;
const group = (id: string, watch: StatementItem[], summarize = false) =>
  ({ id, name: id, summarize, recordType: "group", watch, balance: watch.reduce((sum, item) => sum + item.balance, 0) }) as unknown as StatementItem;

describe("the two sides of a statement", () => {
  const watch = [group("Banks", [book("HDFC", 500), book("SBI", -200)]), group("Loans", [book("Car loan", -300)])];

  it("puts every group with its books on the side of their balance", () => {
    const { dr, cr } = statementSides({ watch });
    expect(cr.sections.map((s) => (s.type === "group" ? [s.group.name, s.total] : s.item.name))).toEqual([["Banks", 500]]);
    expect(dr.sections.map((s) => (s.type === "group" ? [s.group.name, s.total] : s.item.name))).toEqual([["Banks", -200], ["Loans", -300]]);
  });

  it("is equal when what is added to it makes it so, and then carries nothing forward", () => {
    const sides = statementSides({ watch: [...watch, group("Cash", [book("Cash", 1000)])], extra: [{ name: "Capital A/c", balance: -1000 }], forward: { more: "Surplus", less: "Short" } });
    expect(sides.dr.extra).toEqual([{ name: "Capital A/c", balance: -1000 }]);
    expect(sides.cr.extra).toEqual([]);
    expect(sides.dr.forward).toBeUndefined();
    expect(sides.cr.forward).toBeUndefined();
    expect(sides.total).toBe(1500);
    expect(sides.net).toBe(0);
  });

  it("carries the difference to the side that is less", () => {
    const more = statementSides({ watch: [book("Fees", 900), book("Rent", -300)], forward: { more: "Profit", less: "Loss" } });
    expect(more.dr.forward).toEqual({ name: "Profit", balance: -600 });
    expect(more.cr.forward).toBeUndefined();
    expect(more.total).toBe(900);

    const less = statementSides({ watch: [book("Fees", 100), book("Rent", -300)], forward: { more: "Profit", less: "Loss" } });
    expect(less.cr.forward).toEqual({ name: "Loss", balance: 200 });
    expect(less.dr.forward).toBeUndefined();
    expect(less.total).toBe(300);
  });

  it("takes paise as they are read: a crumb of a paisa is no difference", () => {
    const sides = statementSides({ watch: [book("a", 0.1), book("b", 0.2), book("c", -0.3)], forward: { more: "Surplus", less: "Short" } });
    expect(sides.dr.forward).toBeUndefined();
    expect(sides.cr.forward).toBeUndefined();
    expect(sides.net).toBe(0);
  });

  it("without a word for it says the difference and carries nothing", () => {
    const sides = statementSides({ watch: [group("Office", [book("Stationery", -400), book("Refund", 150)])], allBooks: true });
    expect(sides.net).toBe(-250);
    expect(sides.dr.forward).toBeUndefined();
    expect(sides.cr.forward).toBeUndefined();
    expect(sides.dr.total).toBe(-400);
    expect(sides.cr.total).toBe(150);
  });
});

describe("how the capital came about", () => {
  const steps = (opening: number, watch: StatementItem[]) =>
    capitalSteps(opening, statementSides({ watch, extra: [{ name: "Opening capital", balance: opening }], forward: { more: "Balance", less: "Short" } }));

  it("says the opening, what was earned and what was spent or drawn", () => {
    const fees = group("Fees", [book("Design", 700), book("Refund", -50)]);
    expect(steps(1000, [group("Drawings", [book("Home", -200)]), fees, book("Gift", 40)])).toEqual({ opening: 1000, earned: 740, spent: -250 });
  });

  it("does not take an opening below nothing for something spent", () => {
    expect(steps(-500, [group("Fees", [book("Design", 1000)]), group("Rent", [book("Office", -300)])])).toEqual({ opening: -500, earned: 1000, spent: -300 });
  });
});

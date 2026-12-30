import { describe, expect, it } from "vitest";
import type { StatementItem } from "../core/report/statementGroups";
import { groupTable, openBook, splitRows, statementTable, tableHeight, tableLists, tableRows } from "../core/report/statementTable";
import { statementSides } from "../core/report/statementSides";
import type { Group } from "../core/group/_schema";

const book = (id: string, balance: number) => ({ id, name: id, balance, recordType: "account-book" }) as unknown as StatementItem;
const group = (id: string, watch: StatementItem[], summarize = false, type = "Account") =>
  ({ id, name: id, type, summarize, recordType: "group", watch, balance: watch.reduce((sum, item) => sum + item.balance, 0) }) as unknown as StatementItem & Group;
const names = (rows: { name: string }[]) => rows.map((row) => row.name);
const books = (count: number, from = 1, sign = 1) => Array.from({ length: count }, (_, at) => book(`Book ${from + at}`, sign * 100 * (at + 1)));

const sheet = (watch: StatementItem[], capital = 0) => statementSides({ watch, extra: [{ name: "Capital A/c", balance: -capital }], forward: { more: "Surplus", less: "Short" } });

describe("the lines of a statement's table", () => {
  const { dr, cr } = sheet([group("Fixed Assets", [book("Car", 500), book("Sold bike", 0)]), group("Old group", [book("Closed account", 0)]), group("Banks", [book("HDFC", 300), book("SBI OD", -200)], true), book("Cash", 80), book("Empty purse", 0)], 400);

  it("has each group with its books under it, as the report has them, and leaves out what is nil", () => {
    expect(tableRows(cr).map(({ name, value, kind }) => [kind, name, value])).toEqual([
      ["head", "Fixed Assets", 500],
      ["book", "Car", 500],
      ["line", "Banks", 100],
      ["line", "Cash", 80],
    ]);
  });

  it("begins with the capital and ends with what makes both sides equal", () => {
    expect(tableRows(dr).map(({ name, value, kind }) => [kind, name, value])).toEqual([
      ["own", "Capital A/c", -400],
      ["own", "Surplus", -280],
    ]);
  });

  it("knows which book or group a line is, for what pressing it opens", () => {
    expect(tableRows(cr).map((row) => row.item?.recordType)).toEqual(["group", "account-book", "group", "account-book"]);
    expect(tableRows(dr).map((row) => row.item)).toEqual([undefined, undefined]);
  });
});

describe("the two sides of a table", () => {
  const sides = sheet([group("Fees", [book("Design", 900)]), group("Home", [book("Food", -250), book("Refund", 40)])]);

  it("are Cr on the left and Dr on the right: what is owed, but also what was earned", () => {
    const [account, ledger] = (["account", "ledger"] as const).map((kind) => statementTable(sides, kind));
    const [less, more] = [["Home", "Food", "Surplus"], ["Fees", "Design", "Home", "Refund"]];
    expect(account.sides.map(names)).toEqual([less, more]);
    expect(ledger.sides.map(names)).toEqual([more, less]);
    expect([account.totals, ledger.totals]).toEqual([[-940, 940], [940, -940]]);
  });
});

describe("one side in lists beside each other", () => {
  const rows = tableRows(sheet([group("A", books(3)), group("B", books(4, 10)), group("C", books(1, 20)), book("Loose", 5)]).cr);
  const height = (lists: unknown[][]) => Math.max(...lists.map((list) => list.length));

  it("is cut only before a group or a loose line, never between a group and its books", () => {
    for (const count of [2, 3, 4]) {
      const lists = splitRows(rows, count, () => 1);
      expect(lists.flat()).toEqual(rows);
      lists.forEach((list) => expect(list[0].kind).not.toBe("book"));
    }
  });

  it("has them as even as that allows", () => {
    expect(splitRows(rows, 2, () => 1).map((list) => list[0].name)).toEqual(["A", "B"]);
    expect(height(splitRows(rows, 3, () => 1))).toBe(5);
    expect(height(splitRows(rows, 9, () => 1))).toBe(5);
  });

  it("is one list when there is nothing to cut", () => {
    expect(splitRows([], 3, () => 1)).toEqual([[]]);
    expect(splitRows(rows, 1, () => 1)).toEqual([rows]);
  });
});

describe("a table at a width", () => {
  const long = statementTable(sheet([group("Loans", books(4, 1, -1)), group("Banks", books(9, 10)), group("Debtors", books(9, 30)), group("Deposits", books(8, 50))], 900), "account");
  const short = statementTable(sheet([group("Loans", books(1, 1, -1)), group("Banks", books(3, 10))], 900), "account");
  const shape = (table: typeof long, width: number, phone = false) => tableLists(table, width, phone).map((side) => side.length);

  it("has both sides beside each other on every screen, one list each on a phone", () => {
    expect(shape(long, 374, true)).toEqual([1, 1]);
    expect(shape(long, 304, true)).toEqual([1, 1]);
    expect(shape(short, 374, true)).toEqual([1, 1]);
  });

  it("gives the longer side more lists where there is room for them", () => {
    expect(shape(long, 1110)).toEqual([1, 3]);
    expect(shape(long, 760)).toEqual([1, 2]);
  });

  it("stays as the report has it when more lists would save next to nothing", () => {
    expect(shape(short, 1110)).toEqual([1, 1]);
  });

  it("is lower with more lists, and higher where the names need two lines", () => {
    const at = tableHeight(long, false);
    expect(at(1110)).toBeLessThan(at(560) * 0.6);
    const worded = statementTable(sheet([group("Office of the Superintending Engineer", [book("Security deposit with the Housing Board", 125000)])], 900), "account");
    expect(tableHeight(worded, true)(304)).toBeGreaterThan(tableHeight(worded, true)(700));
  });

  it("cannot be narrower than its amounts", () => {
    expect(tableHeight(long, true)(120)).toBe(Infinity);
    expect(tableHeight(long, true)(304)).toBeLessThan(Infinity);
  });
});

describe("the table of a group that is one line above", () => {
  it("has its two sides, what each comes to, and the net", () => {
    const table = groupTable(group("Banks", [book("HDFC", 500), book("SBI", 100), book("OD", -200), book("Nil", 0)], true));
    expect(table.sides.map(names)).toEqual([["OD"], ["HDFC", "SBI"]]);
    expect(table.totals).toEqual([-200, 600]);
    expect(table.net).toBe(400);
    expect(table.books).toBe(3);
  });

  it("has what ledgers earned on the left, and what they spent on the right", () => {
    const table = groupTable(group("Studio", [book("Fees", 900), book("Prints", -30), book("Wages", -200)], true, "Ledger"));
    expect(table.sides.map(names)).toEqual([["Fees"], ["Prints", "Wages"]]);
    expect(table.totals).toEqual([900, -230]);
    expect(table.net).toBe(670);
  });

  it("has no totals where each side is one amount", () => {
    expect(groupTable(group("Banks", [book("HDFC", 500), book("OD", -200)], true)).totals).toBeUndefined();
  });

  it("opens the groups in it, also those that are one line elsewhere", () => {
    const table = groupTable(group("Money", [group("Banks", [book("HDFC", 500)], true), book("Cash", 20)], true));
    expect(table.sides[1].map(({ kind, name }) => [kind, name])).toEqual([["head", "Banks"], ["book", "HDFC"], ["line", "Cash"]]);
  });

  it("is never so narrow that a word is cut or the net balance needs two lines", () => {
    const fixed = tableHeight(groupTable(group("Fixed Assets", [book("Computers & Laptop", 140000), book("Car", 640000)], true)), false);
    expect(fixed(140)).toBe(Infinity);
    expect(fixed(200)).toBeLessThan(Infinity);
    const crores = tableHeight(groupTable(group("Land", [book("Plot", 123456789), book("Shed", 5)], true)), false);
    expect(crores(200)).toBe(Infinity);
    expect(crores(230)).toBeLessThan(Infinity);
    const worded = tableHeight(groupTable(group("Fees", [book("Electricityconnection", 100000), book("Tea", 5)], true)), false);
    expect(worded(190)).toBe(Infinity);
    expect(worded(240)).toBeLessThan(Infinity);
  });

  it("has room for both of its sides also on a small phone, and shares the line with another only if it is one-sided", () => {
    const both = tableHeight(groupTable(group("Banks", [book("HDFC", 500), book("OD", -200)], true)), true);
    expect(both(304)).toBeLessThan(Infinity);
    expect(both(183)).toBe(Infinity);
    expect(tableHeight(groupTable(group("Deposits", books(2), true)), true)(183)).toBeLessThan(Infinity);
  });

  it("stands in lists over the whole width when all its books are on one side", () => {
    const deposits = groupTable(group("Deposits", books(4), true));
    expect(tableLists(deposits, 374, true).map((side) => side.length)).toEqual([0, 2]);
    expect(tableLists(deposits, 184, true).map((side) => side.length)).toEqual([0, 1]);
  });
});

describe("two statements like an open book", () => {
  const even = (rows: number) => (width: number) => (width < 480 ? Infinity : rows * 28);

  it("are beside each other where both have room", () => {
    expect(openBook(even(20), even(22), 1110, 16)).toBe(547);
  });

  it("are one under the other on a phone, a tablet and where that is lower", () => {
    expect(openBook(even(20), even(22), 374, 16)).toBeNull();
    expect(openBook(even(20), even(22), 760, 16)).toBeNull();
    const wide = (width: number) => (width < 480 ? Infinity : width < 1000 ? 1600 : 500);
    expect(openBook(even(5), wide, 1110, 16)).toBeNull();
  });

  it("gives the longer one more of the width when it then ends earlier", () => {
    const long = (width: number) => (width < 480 ? Infinity : width < 600 ? 900 : 620);
    const first = openBook(even(12), long, 1110, 16)!;
    expect(1110 - 16 - first).toBeGreaterThanOrEqual(600);
    expect(first).toBeGreaterThanOrEqual(480);
  });
});

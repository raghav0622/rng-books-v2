import { describe, expect, it } from "vitest";
import { flowOf, inMonths, monthRows, movesOf, spanName, type Scope, type Span } from "@/core/insights/flow";
import { assembleYear } from "@/core/year/watch";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

function year() {
  const draft = makeDraft();
  const group = (name: string, type: "Account" | "Ledger") =>
    draft.createGroup({ name, type, group: type === "Account" ? BALANCE_SHEET_GROUP_ID : CAPITAL_ACCOUNT_GROUP_ID } as never).id;
  const bankGroup = group("Bank Accounts", "Account");
  const cashGroup = group("Cash-in-Hand", "Account");
  const fixed = group("Fixed Assets", "Account");
  const loans = group("Secured Loans", "Account");
  const expenses = group("Indirect Expenses", "Ledger");
  const income = group("Direct Incomes", "Ledger");
  const bank = draft.createAccount({ name: "Bank", group: bankGroup });
  draft.createSpecialVoucher({
    primaryBook: bank.id,
    primaryBookType: "account-book",
    transacionCategory: "open",
    type: "CR",
    amount: 10000,
    date: new Date(2024, 3, 1),
    particular: "Opening balance",
  });
  const cash = draft.createAccount({ name: "Cash", group: cashGroup });
  const car = draft.createAccount({ name: "Car", group: fixed });
  const loan = draft.createAccount({ name: "Car loan", group: loans });
  const rent = draft.createLedger({ name: "Rent", group: expenses });
  const power = draft.createLedger({ name: "Electricity", group: expenses });
  const fees = draft.createLedger({ name: "Fees", group: income });
  const post = (type: "CR" | "DR", amount: number, a: { id: string; recordType: string }, b: { id: string; recordType: string }) =>
    draft.createSimpleVoucher({
      date: new Date(2024, 4, 1),
      amount,
      type,
      primaryBook: a.id,
      primaryBookType: a.recordType as never,
      secondaryBook: b.id,
      secondaryBookType: b.recordType as never,
    });
  post("CR", 100000, bank, fees);
  post("DR", 24000, bank, rent);
  post("DR", 3000, bank, power);
  post("DR", 5000, bank, cash); // own transfer: left out
  post("DR", 1000, cash, power);
  post("DR", 500000, bank, car);
  post("CR", 400000, bank, loan);
  return assembleYear(draft.data);
}

const look = (scope: Scope, span?: Span) => {
  const fy = year();
  return flowOf(movesOf(fy.accounts, fy.groups, scope), fy, span);
};
const idOf = (name: string, fy = year()) => fy.accounts.find((account) => account.name === name)!.id;
const said = (side: ReturnType<typeof look>["in"]) => side.groups.map((group) => [group.name, group.amount, group.books.map((book) => [book.name, book.amount])]);

describe("where the money came from and went", () => {
  it("in cash and bank: by the group and the book on the other side, the largest first", () => {
    const flow = look("cash");
    expect(said(flow.in)).toEqual([["Secured Loans", 400000, [["Car loan", 400000]]], ["Direct Incomes", 100000, [["Fees", 100000]]]]);
    expect(said(flow.out)).toEqual([["Fixed Assets", 500000, [["Car", 500000]]], ["Indirect Expenses", 28000, [["Rent", 24000], ["Electricity", 4000]]]]);
    expect([flow.in.total, flow.out.total, flow.net]).toEqual([500000, 528000, -28000]);
  });

  it("begins with the opening balance and ends with what cash and bank hold", () => {
    const fy = year();
    const flow = look("cash");
    expect(flow.opening).toBe(10000);
    expect(flow.closing).toBe(fy.accounts.filter((a) => a.name === "Bank" || a.name === "Cash").reduce((sum, a) => sum + a.balance, 0));
  });

  it("says what day to day, assets and loans made of it", () => {
    expect(look("cash").parts).toEqual([
      { name: "Day to day", net: 72000 },
      { name: "Assets and investments", net: -500000 },
      { name: "Loans and drawings", net: 400000 },
    ]);
  });

  it("in all accounts together: only what came from or went to a ledger", () => {
    const flow = look("all");
    expect(said(flow.in)).toEqual([["Direct Incomes", 100000, [["Fees", 100000]]]]);
    expect(said(flow.out)).toEqual([["Indirect Expenses", 28000, [["Rent", 24000], ["Electricity", 4000]]]]);
  });

  it("in one account: its moves to one's other accounts too", () => {
    const fy = year();
    const flow = flowOf(movesOf(fy.accounts, fy.groups, idOf("Cash", fy)), fy);
    expect(said(flow.in)).toEqual([["Bank Accounts", 5000, [["Bank", 5000]]]]);
    expect(said(flow.out)).toEqual([["Indirect Expenses", 1000, [["Electricity", 1000]]]]);
    expect(flow.parts).toEqual([{ name: "Day to day", net: -1000 }, { name: "Own cash and bank", net: 5000 }]);
  });

  it("in some months: with what the ones before them left", () => {
    const flow = look("cash", { from: "2024-05", to: "2024-05" });
    expect([flow.opening, flow.in.total, flow.out.total, flow.closing]).toEqual([10000, 500000, 528000, -18000]);
    const later = look("cash", { from: "2024-06", to: "2024-08" });
    expect([later.opening, later.in.total, later.out.total, later.closing]).toEqual([-18000, 0, 0, -18000]);
    expect(later.in.groups).toEqual([]);
    const before = look("cash", { from: "2024-04", to: "2024-04" });
    expect([before.opening, before.net, before.closing]).toEqual([10000, 0, 10000]);
  });
});

describe("month by month", () => {
  const months = [{ key: "2024-04", label: "Apr 2024" }, { key: "2024-05", label: "May 2024" }];

  it("says what came in, went out and was left, without the opening balance", () => {
    const fy = year();
    expect(monthRows(movesOf(fy.accounts, fy.groups, "all"), months)).toEqual([
      { key: "2024-04", label: "Apr 2024", in: 0, out: 0, net: 0 },
      { key: "2024-05", label: "May 2024", in: 100000, out: 28000, net: 72000 },
    ]);
    expect(monthRows(movesOf(fy.accounts, fy.groups, idOf("Cash", fy)), months)[1]).toMatchObject({ in: 5000, out: 1000, net: 4000 });
  });

  it("adds paise without crumbs", () => {
    const line = (amount: number) => ({ date: new Date(2024, 4, 2), type: "DR" as const, amount, transacionCategory: "simple", primaryBook: "a", secondaryBook: "x" });
    const books = [{ id: "a", name: "Bank", group: "g", balance: 0, transactions: [line(0.1), line(0.2)] }];
    expect(monthRows(movesOf(books, [], "all"), months)[1].out).toBe(0.3);
  });
});

describe("a stretch of the year", () => {
  const months = ["04", "05", "06", "07", "08", "09", "10", "11", "12"].map((m) => ({ key: `2026-${m}`, label: "" })).concat(["01", "02", "03"].map((m) => ({ key: `2027-${m}`, label: "" })));

  it("has a name", () => {
    expect(spanName(null, months)).toBe("Whole year");
    expect(spanName({ from: "2026-12", to: "2026-12" }, months)).toBe("December 2026");
    expect(spanName({ from: "2026-07", to: "2026-09" }, months)).toBe("Q2, Jul to Sep 2026");
    expect(spanName({ from: "2027-01", to: "2027-03" }, months)).toBe("Q4, Jan to Mar 2027");
  });

  it("leaves only its entries in the books, also a year back", () => {
    const line = (y: number, m: number) => ({ date: new Date(y, m - 1, 9), type: "CR" as const, amount: 1, transacionCategory: "simple", primaryBook: "a" });
    const books = [{ id: "a", name: "Fees", group: "g", transactions: [line(2025, 12), line(2026, 1), line(2026, 12), line(2027, 1)] }];
    const left = (span: Span | null, back?: number) => inMonths(books, span, back)[0].transactions.map((row) => row.date.getFullYear() * 100 + row.date.getMonth() + 1);
    expect(left({ from: "2026-12", to: "2026-12" })).toEqual([202612]);
    expect(left({ from: "2027-01", to: "2027-03" }, 1)).toEqual([202601]);
    expect(left({ from: "2026-10", to: "2027-03" }, 1)).toEqual([202512, 202601]);
    expect(left(null)).toHaveLength(4);
  });
});

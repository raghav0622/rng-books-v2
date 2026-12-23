import { describe, expect, it } from "vitest";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

const setup = () => {
  const draft = makeDraft();
  const cash = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
  const food = draft.createLedger({ name: "Food", group: CAPITAL_ACCOUNT_GROUP_ID });
  const rent = draft.createLedger({ name: "Rent", group: CAPITAL_ACCOUNT_GROUP_ID });
  const post = (day: number, amount: number) =>
    draft.createSimpleVoucher({
      date: new Date(2024, 4, day), amount, type: "DR", particular: "p" + amount,
      primaryBook: cash.id, primaryBookType: "account-book", secondaryBook: food.id, secondaryBookType: "ledger-book",
    } as never);
  const rows = [post(1, 10), post(5, 20), post(5, 30), post(5, 40), post(9, 50)] as any[];
  const edit = (row: any, change: object) =>
    draft.updateSimpleVoucher(row, { ...row, ...change } as never);
  const amounts = (id: string) => draft.data.entries[id].map((row) => row.amount);
  return { draft, cash, food, rent, rows, edit, amounts };
};

describe("editing an entry keeps its serial", () => {
  it("in both books, with balances worked out again", () => {
    const { draft, cash, food, rows, edit, amounts } = setup();
    edit(rows[1], { amount: 25, date: new Date(2024, 4, 5, 18, 30) });
    expect(amounts(cash.id)).toEqual([10, 25, 30, 40, 50]);
    expect(amounts(food.id)).toEqual([10, 25, 30, 40, 50]);
    expect(draft.data.entries[cash.id].map((row) => row.serial)).toEqual([1, 2, 3, 4, 5]);
    expect(draft.data.accounts[cash.id].balance).toBe(-155);
  });

  it("when only the other book changes", () => {
    const { cash, food, rent, rows, edit, amounts } = setup();
    edit(rows[1], { secondaryBook: rent.id });
    expect(amounts(cash.id)).toEqual([10, 20, 30, 40, 50]);
    expect(amounts(food.id)).toEqual([10, 30, 40, 50]);
    expect(amounts(rent.id)).toEqual([20]);
  });

  it("and moves only when the new date needs it", () => {
    const { cash, rows, edit, amounts } = setup();
    edit(rows[1], { date: new Date(2024, 4, 3) });
    expect(amounts(cash.id)).toEqual([10, 20, 30, 40, 50]);
    edit(rows[0], { date: new Date(2024, 4, 7) });
    expect(amounts(cash.id)).toEqual([20, 30, 40, 10, 50]);
  });
});

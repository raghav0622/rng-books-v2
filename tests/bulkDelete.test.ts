import { describe, expect, it } from "vitest";
import { booksOfEntries, entriesExceptOpening } from "@/core/voucher/bulkDelete";
import type { BookEntry } from "@/core/voucher/_schema";
import type { RemovedVoucher } from "@/core/year/draft";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

function setup() {
  const draft = makeDraft();
  const g1 = draft.createGroup({ name: "Bank Accounts", type: "Account", group: BALANCE_SHEET_GROUP_ID } as never).id;
  const g2 = draft.createGroup({ name: "Expenses", type: "Ledger", group: CAPITAL_ACCOUNT_GROUP_ID } as never).id;
  const bank = draft.createAccount({ name: "Bank", group: g1 });
  const rent = draft.createLedger({ name: "Rent", group: g2 });
  draft.createSpecialVoucher({ primaryBook: bank.id, primaryBookType: "account-book", transacionCategory: "open", type: "CR", amount: 10000, date: new Date(2024, 3, 1), particular: "Opening balance" } as never);
  [4, 6, 8].forEach((m) =>
    draft.createSimpleVoucher({ date: new Date(2024, m, 10), amount: 1000 * (m - 3), type: "DR", primaryBook: bank.id, primaryBookType: "account-book", secondaryBook: rent.id, secondaryBookType: "ledger-book" } as never)
  );
  return { draft, bank: bank.id, rent: rent.id };
}

describe("deleting many entries", () => {
  it("keeps the opening balance and the other book follows", () => {
    const { draft, bank, rent } = setup();
    const rows = entriesExceptOpening(draft.data.entries[bank] as BookEntry[]);
    expect(rows).toHaveLength(3);
    expect(booksOfEntries(rows).sort()).toEqual([bank, rent].sort());
    rows.forEach((row) => draft.takeVoucher(row));
    expect(draft.accountView(bank)!.transactions).toHaveLength(1);
    expect(draft.accountView(bank)!.balance).toBe(10000);
    expect(draft.ledgerView(rent)!.transactions).toHaveLength(0);
    expect(draft.ledgerView(rent)!.balance).toBe(0);
  });

  it("Undo brings every entry back in its place", () => {
    const { draft, bank, rent } = setup();
    const before = draft.accountView(bank)!.transactions.map((row) => [row.id, row.nextBalance]);
    const rentBalance = draft.ledgerView(rent)!.balance;
    const taken: RemovedVoucher[] = entriesExceptOpening(draft.data.entries[bank] as BookEntry[]).map((row) => draft.takeVoucher(row));
    [...taken].reverse().forEach((item) => draft.restoreVoucher(item));
    expect(draft.accountView(bank)!.transactions.map((row) => [row.id, row.nextBalance])).toEqual(before);
    expect(draft.ledgerView(rent)!.balance).toBe(rentBalance);
  });
});

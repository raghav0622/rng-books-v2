import { describe, expect, it } from "vitest";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

// The same steps the book page's Delete button runs (core/account/_api.ts).
function deleteWithEntries(draft: ReturnType<typeof makeDraft>, id: string, kind: "account" | "ledger") {
  const rows = draft.data.entries[id] || [];
  rows.forEach((row) => draft.deleteVoucher(row));
  if (kind === "account") draft.deleteAccount(id);
  else draft.deleteLedger(id);
}

describe("deleting a book", () => {
  const setup = () => {
    const draft = makeDraft();
    const bankGroup = draft.createGroup({ name: "Bank Accounts", type: "Account", group: BALANCE_SHEET_GROUP_ID } as never).id;
    const expenses = draft.createGroup({ name: "Indirect Expenses", type: "Ledger", group: CAPITAL_ACCOUNT_GROUP_ID } as never).id;
    const bank = draft.createAccount({ name: "Bank", group: bankGroup });
    const rent = draft.createLedger({ name: "Rent", group: expenses });
    const empty = draft.createLedger({ name: "Unused", group: expenses });
    draft.createSimpleVoucher({
      date: new Date(2024, 4, 1),
      amount: 5000,
      type: "DR",
      primaryBook: bank.id,
      primaryBookType: "account-book",
      secondaryBook: rent.id,
      secondaryBookType: "ledger-book",
    } as never);
    return { draft, bank, rent, empty };
  };

  it("removes its entries from the other book too", () => {
    const { draft, bank, rent } = setup();
    deleteWithEntries(draft, rent.id, "ledger");
    expect(draft.data.ledgers[rent.id]).toBeUndefined();
    expect(draft.data.entries[bank.id]).toHaveLength(0);
    expect(draft.accountView(bank.id)?.balance).toBe(0);
  });

  it("deletes a book that never had an entry", () => {
    const { draft, empty } = setup();
    deleteWithEntries(draft, empty.id, "ledger");
    expect(draft.data.ledgers[empty.id]).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import { entryDocData } from "@/core/year/io";
import type { SimpleVoucher } from "@/core/voucher/_schema";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

function setup() {
  const draft = makeDraft();
  const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID });
  const rent = draft.createLedger({ name: "Rent", group: CAPITAL_ACCOUNT_GROUP_ID });
  const voucher = draft.createSimpleVoucher({
    date: new Date(2024, 4, 1),
    amount: 45000,
    type: "DR",
    particular: "Rent May",
    reference: " 004512 ",
    primaryBook: bank.id,
    primaryBookType: "account-book",
    secondaryBook: rent.id,
    secondaryBookType: "ledger-book",
  }) as SimpleVoucher;
  return { draft, bank, rent, voucher };
}

describe("cheque / UPI reference", () => {
  it("is kept trimmed on the voucher and on both book lines", () => {
    const { draft, bank, rent, voucher } = setup();
    expect(draft.getVoucher(voucher.id)?.reference).toBe("004512");
    expect((draft.accountView(bank.id)!.transactions[0] as SimpleVoucher).reference).toBe("004512");
    expect((draft.ledgerView(rent.id)!.transactions[0] as SimpleVoucher).reference).toBe("004512");
  });
});

describe("edit history", () => {
  it("keeps what the entry was before each edit, on the voucher only", () => {
    const { draft, bank, rent, voucher } = setup();
    const edit = (amount: number, particular: string) =>
      draft.updateSimpleVoucher(draft.getVoucher(voucher.id) as SimpleVoucher, {
        amount,
        date: new Date(2024, 4, 1),
        type: "DR",
        particular,
        reference: "004512",
        secondaryBook: rent.id,
        secondaryBookType: "ledger-book",
      });
    edit(46000, "Rent May");
    // The book line (no history on it) must not wipe the voucher's history.
    draft.updateSimpleVoucher(draft.accountView(bank.id)!.transactions[0] as SimpleVoucher, {
      amount: 47000,
      date: new Date(2024, 4, 1),
      type: "DR",
      particular: "Rent for May",
      secondaryBook: rent.id,
      secondaryBookType: "ledger-book",
    });
    const history = draft.getVoucher(voucher.id)!.history!;
    expect(history.map((change) => change.amount)).toEqual([45000, 46000]);
    expect(history[1].reference).toBe("004512");
    expect(draft.getVoucher(voucher.id)!.reference).toBeUndefined();

    const lines = draft.accountView(bank.id)!.transactions;
    const stored = entryDocData(lines as never, "u1", "fy") as { transactions: Record<string, unknown>[] };
    expect(stored.transactions[0].history).toBeUndefined();
    expect(stored.transactions[0].amount).toBe(47000);
  });

  it("keeps only the last 10 edits", () => {
    const { draft, rent, voucher } = setup();
    for (let i = 1; i <= 12; i++) {
      draft.updateSimpleVoucher(draft.getVoucher(voucher.id) as SimpleVoucher, {
        amount: 45000 + i,
        date: new Date(2024, 4, 1),
        type: "DR",
        secondaryBook: rent.id,
        secondaryBookType: "ledger-book",
      });
    }
    const history = draft.getVoucher(voucher.id)!.history!;
    expect(history).toHaveLength(10);
    expect(history[9].amount).toBe(45011);
  });
});

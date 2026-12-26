import { describe, expect, it } from "vitest";
import { duplicateKey, findDuplicate } from "@/core/voucher/duplicates";
import { defaultMonth, dueDate, monthsOfYear, recurringVoucherId } from "@/core/recurring/schedule";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

function books() {
  const draft = makeDraft();
  const a = draft.createAccount({ name: "A", group: BALANCE_SHEET_GROUP_ID });
  const b = draft.createAccount({ name: "B", group: BALANCE_SHEET_GROUP_ID });
  const l = draft.createLedger({ name: "L", group: CAPITAL_ACCOUNT_GROUP_ID });
  const post = (amount: number, to: "b" | "l", day = 1) =>
    draft.createSimpleVoucher({
      amount, date: new Date(2024, 4, day), type: "CR", particular: undefined,
      primaryBook: a.id, primaryBookType: "account-book",
      secondaryBook: to === "b" ? b.id : l.id,
      secondaryBookType: to === "b" ? "account-book" : "ledger-book",
    });
  return { draft, a, b, l, post };
}

describe("undo delete", () => {
  it.each(["b", "l"] as const)("puts an entry with book %s back exactly", (to) => {
    const { draft, a, b, l, post } = books();
    post(100, to);
    const middle = post(200, to);
    post(300, to);
    const snapshot = () =>
      JSON.stringify([draft.accountView(a.id), draft.accountView(b.id), draft.ledgerView(l.id)].map((book) => [book!.balance, book!.transactions]));
    const before = snapshot();
    const removed = draft.takeVoucher(middle);
    expect(draft.accountView(a.id)!.balance).toBe(400);
    draft.restoreVoucher(removed);
    expect(snapshot()).toBe(before);
    draft.restoreVoucher(removed); // pressing twice adds nothing
    expect(snapshot()).toBe(before);
  });

  it("undoes a delete made from the other account's page", () => {
    const { draft, a, b, post } = books();
    const voucher = post(250, "b");
    const seenFromB = draft.accountView(b.id)!.transactions[0];
    const removed = draft.takeVoucher(seenFromB);
    expect(draft.accountView(b.id)!.balance).toBe(0);
    draft.restoreVoucher(removed);
    expect(draft.accountView(a.id)!.balance).toBe(250);
    expect(draft.accountView(b.id)!.balance).toBe(-250);
    expect(draft.getVoucher(voucher.id)!.primaryBook).toBe(a.id);
  });
});

describe("duplicates", () => {
  it("sees the same entry from either account", () => {
    const { draft, a, b, post } = books();
    const voucher = post(150, "b");
    const fromB = draft.accountView(b.id)!.transactions[0];
    expect(fromB.type).toBe("DR");
    expect(duplicateKey(fromB as never)).toBe(duplicateKey(voucher));
    expect(findDuplicate({ ...voucher, id: "x" } as never, draft.accountView(a.id)!.transactions as never[])).toBeTruthy();
  });

  it("sees account and ledger in either order, and ignores real differences", () => {
    const { a, l, post } = books();
    const v = post(150, "l");
    const reversed = { ...v, primaryBook: l.id, primaryBookType: "ledger-book", secondaryBook: a.id, secondaryBookType: "account-book" };
    expect(duplicateKey(reversed)).toBe(duplicateKey(v));
    expect(duplicateKey({ ...v, amount: 151 })).not.toBe(duplicateKey(v));
    expect(duplicateKey({ ...v, type: "DR" })).not.toBe(duplicateKey(v));
    expect(duplicateKey({ ...v, date: new Date(2024, 4, 2) })).not.toBe(duplicateKey(v));
    expect(duplicateKey({ ...v, secondaryBook: null })).toBeNull();
  });
});

describe("recurring", () => {
  it("lists twelve months and clamps the day", () => {
    const months = monthsOfYear(new Date(2024, 3, 1), new Date(2025, 2, 31));
    expect(months).toHaveLength(12);
    expect([months[0].key, months[11].key]).toEqual(["2024-04", "2025-03"]);
    expect(dueDate("2025-02", 31)).toEqual(new Date(2025, 1, 28));
    expect(dueDate("2024-05", 5)).toEqual(new Date(2024, 4, 5));
    expect(defaultMonth(months, new Date(2024, 6, 9))).toBe("2024-07");
    expect(defaultMonth(months, new Date(2026, 0, 1))).toBe("2025-03");
  });

  it("cannot post one month twice, but can after a delete", () => {
    const { draft, a, l } = books();
    const payload = {
      amount: 10, date: new Date(2024, 4, 1), type: "DR" as const, particular: "Rent",
      primaryBook: a.id, primaryBookType: "account-book" as const,
      secondaryBook: l.id, secondaryBookType: "ledger-book" as const,
    };
    const id = recurringVoucherId("t1", "2024-05");
    const voucher = draft.createSimpleVoucher(payload, id);
    expect(voucher.id).toBe(id);
    expect(() => draft.createSimpleVoucher(payload, id)).toThrow(/already posted/);
    draft.deleteVoucher(voucher);
    expect(draft.createSimpleVoucher(payload, id).id).toBe(id);
  });
});

describe("bills", () => {
  it("sent with a new entry are on it and in both books, under the id they were sent with", () => {
    const { draft, a, b } = books();
    const bill = { path: "bills/u/f/new-entry/x.pdf", name: "x.pdf", size: 1, contentType: "application/pdf" };
    const payload = {
      amount: 10, date: new Date(2024, 4, 1), type: "DR" as const, particular: "Chair",
      primaryBook: a.id, primaryBookType: "account-book" as const,
      secondaryBook: b.id, secondaryBookType: "account-book" as const,
    };
    const made = draft.createSimpleVoucher(payload, "new-entry", [bill]);
    expect(made).toMatchObject({ id: "new-entry", bills: [bill] });
    expect(draft.getVoucher("new-entry")!.bills).toEqual([bill]);
    expect(draft.accountView(a.id)!.transactions[0].bills).toEqual([bill]);
    expect(draft.accountView(b.id)!.transactions[0].bills).toEqual([bill]);
    // Without any, nothing empty is stored.
    expect("bills" in draft.createSimpleVoucher({ ...payload, amount: 11 }, undefined, [])).toBe(false);
  });

  it("stay on the entry and both books through an edit", () => {
    const { draft, a, b, l, post } = books();
    const v = post(90, "b");
    const bill = { path: "bills/u/f/v/x.jpg", name: "x.jpg", size: 1, contentType: "image/jpeg" };
    draft.setVoucherBills(v.id, [bill]);
    expect(draft.accountView(a.id)!.transactions[0].bills).toEqual([bill]);
    expect(draft.accountView(b.id)!.transactions[0].bills).toEqual([bill]);
    draft.updateSimpleVoucher(draft.getVoucher(v.id) as never, {
      amount: 95, date: new Date(2024, 4, 1), type: "CR", particular: "", secondaryBook: l.id, secondaryBookType: "ledger-book",
    } as never);
    expect(draft.getVoucher(v.id)!.bills).toEqual([bill]);
    expect(draft.ledgerView(l.id)!.transactions[0].bills).toEqual([bill]);
  });
});

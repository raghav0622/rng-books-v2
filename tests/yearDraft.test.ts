import { describe, expect, it } from "vitest";
import { APIError } from "@/rng-resource";
import {
  BALANCE_SHEET_GROUP_ID,
  CAPITAL_ACCOUNT_GROUP_ID,
  makeDraft,
} from "./helpers/yearFixture";

/** A year with one account, and a way to put entries in it. */
function withCash() {
  const draft = makeDraft();
  const account = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
  const ledger = draft.createLedger({ name: "Party", group: CAPITAL_ACCOUNT_GROUP_ID });
  const add = (particular: string, date: Date, type: "CR" | "DR" = "CR", amount = 10) =>
    draft.createSimpleVoucher({ amount, date, type, particular, primaryBook: account.id, primaryBookType: "account-book", secondaryBook: ledger.id, secondaryBookType: "ledger-book" });
  return { draft, account, add };
}

describe("YearDraft", () => {
  it("rejects simple vouchers between the same book", () => {
    const draft = makeDraft();
    const account = draft.createAccount({
      name: "Cash",
      group: BALANCE_SHEET_GROUP_ID,
    });
    expect(() =>
      draft.createSimpleVoucher({
        amount: 100,
        date: new Date(2024, 4, 1),
        type: "CR",
        particular: "bad",
        primaryBook: account.id,
        primaryBookType: "account-book",
        secondaryBook: account.id,
        secondaryBookType: "account-book",
      })
    ).toThrow(APIError);
  });

  it("orients simple vouchers with account as primary over ledger", () => {
    const draft = makeDraft();
    const account = draft.createAccount({
      name: "Bank",
      group: BALANCE_SHEET_GROUP_ID,
    });
    const ledger = draft.createLedger({
      name: "Party",
      group: CAPITAL_ACCOUNT_GROUP_ID,
    });
    const voucher = draft.createSimpleVoucher({
      amount: 200,
      date: new Date(2024, 4, 2),
      type: "DR",
      particular: "pay",
      primaryBook: ledger.id,
      primaryBookType: "ledger-book",
      secondaryBook: account.id,
      secondaryBookType: "account-book",
    });
    expect(voucher.primaryBook).toBe(account.id);
    expect(voucher.secondaryBook).toBe(ledger.id);
  });

  it("flips CR/DR on the secondary side for account–account pairs", () => {
    const draft = makeDraft();
    const a = draft.createAccount({ name: "A", group: BALANCE_SHEET_GROUP_ID });
    const b = draft.createAccount({ name: "B", group: BALANCE_SHEET_GROUP_ID });
    const voucher = draft.createSimpleVoucher({
      amount: 150,
      date: new Date(2024, 4, 3),
      type: "CR",
      particular: "xfer",
      primaryBook: a.id,
      primaryBookType: "account-book",
      secondaryBook: b.id,
      secondaryBookType: "account-book",
    });
    const primaryRows = draft.accountView(a.id)!.transactions;
    const secondaryRows = draft.accountView(b.id)!.transactions;
    expect(primaryRows[0].type).toBe("CR");
    expect(secondaryRows[0].type).toBe("DR");
    expect(secondaryRows[0].primaryBook).toBe(b.id);
    expect(secondaryRows[0].secondaryBook).toBe(a.id);
    expect(voucher.id).toBe(primaryRows[0].id);
  });

  it("recomputes capital carry when ledger balances change", () => {
    const draft = makeDraft();
    draft.upsertCapitalOpen(1000, new Date(2024, 3, 1));
    const ledger = draft.createLedger({
      name: "Capital ledger",
      group: CAPITAL_ACCOUNT_GROUP_ID,
    });
    draft.createSpecialVoucher({
      amount: 300,
      date: new Date(2024, 4, 1),
      type: "CR",
      particular: "add",
      primaryBook: ledger.id,
      primaryBookType: "ledger-book",
      transacionCategory: "carry",
    });
    expect(draft.data.header.capitalCarryFoward).toBe(1300);
    expect(draft.ledgerView(ledger.id)!.balance).toBe(300);
  });

  it("recalculates running balances after inserts", () => {
    const draft = makeDraft();
    const account = draft.createAccount({
      name: "Wallet",
      group: BALANCE_SHEET_GROUP_ID,
    });
    const other = draft.createLedger({
      name: "Other",
      group: CAPITAL_ACCOUNT_GROUP_ID,
    });
    draft.createSimpleVoucher({
      amount: 100,
      date: new Date(2024, 4, 10),
      type: "CR",
      particular: "first",
      primaryBook: account.id,
      primaryBookType: "account-book",
      secondaryBook: other.id,
      secondaryBookType: "ledger-book",
    });
    draft.createSimpleVoucher({
      amount: 40,
      date: new Date(2024, 3, 20),
      type: "DR",
      particular: "backdated",
      primaryBook: account.id,
      primaryBookType: "account-book",
      secondaryBook: other.id,
      secondaryBookType: "ledger-book",
    });
    const rows = draft.accountView(account.id)!.transactions;
    expect(rows).toHaveLength(2);
    expect(rows[0].nextBalance).toBe(-40);
    expect(rows[1].nextBalance).toBe(60);
    expect(draft.accountView(account.id)!.balance).toBe(60);
  });

  it("convertAccountToLedger moves an account into ledgers with entries intact", () => {
    const draft = makeDraft();
    const account = draft.createAccount({
      name: "Convert me",
      group: BALANCE_SHEET_GROUP_ID,
    });
    draft.createSpecialVoucher({
      amount: 90,
      date: new Date(2024, 5, 1),
      type: "CR",
      particular: "seed",
      primaryBook: account.id,
      primaryBookType: "account-book",
      transacionCategory: "carry",
    });
    draft.convertAccountToLedger(account.id, CAPITAL_ACCOUNT_GROUP_ID);
    expect(draft.accountView(account.id)).toBeUndefined();
    const ledger = draft.ledgerView(account.id)!;
    expect(ledger.recordType).toBe("ledger-book");
    expect(ledger.balance).toBe(90);
    const stored = Object.values(draft.data.vouchers)[0];
    expect(stored.primaryBookType).toBe("ledger-book");
  });

  it("mergeLedgers drops bridge vouchers between source and target", () => {
    const draft = makeDraft();
    const source = draft.createLedger({ name: "Src", group: CAPITAL_ACCOUNT_GROUP_ID });
    const target = draft.createLedger({ name: "Dst", group: CAPITAL_ACCOUNT_GROUP_ID });
    const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID });

    draft.createSimpleVoucher({
      amount: 50,
      date: new Date(2024, 4, 1),
      type: "CR",
      particular: "bridge",
      primaryBook: source.id,
      primaryBookType: "ledger-book",
      secondaryBook: target.id,
      secondaryBookType: "ledger-book",
    });
    draft.createSimpleVoucher({
      amount: 20,
      date: new Date(2024, 4, 2),
      type: "CR",
      particular: "keep",
      primaryBook: source.id,
      primaryBookType: "ledger-book",
      secondaryBook: bank.id,
      secondaryBookType: "account-book",
    });

    const bridgeId = Object.values(draft.data.vouchers).find(
      (voucher) => voucher.particular === "bridge"
    )!.id;
    expect(draft.data.vouchers[bridgeId]).toBeDefined();

    draft.mergeLedgers(source.id, target.id);
    expect(draft.data.vouchers[bridgeId]).toBeUndefined();
    expect(draft.ledgerView(source.id)).toBeUndefined();
    expect(draft.ledgerView(target.id)!.balance).toBe(20);
    expect(
      draft.ledgerView(target.id)!.transactions.some((row) => row.particular === "keep")
    ).toBe(true);
  });

  it("deleteVoucher removes both legs of a simple voucher", () => {
    const draft = makeDraft();
    const account = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
    const ledger = draft.createLedger({ name: "Party", group: CAPITAL_ACCOUNT_GROUP_ID });
    const voucher = draft.createSimpleVoucher({
      amount: 75,
      date: new Date(2024, 4, 5),
      type: "CR",
      particular: "pay",
      primaryBook: account.id,
      primaryBookType: "account-book",
      secondaryBook: ledger.id,
      secondaryBookType: "ledger-book",
    });
    expect(draft.accountView(account.id)!.transactions).toHaveLength(1);
    expect(draft.ledgerView(ledger.id)!.transactions).toHaveLength(1);

    draft.deleteVoucher(voucher);
    expect(draft.getVoucher(voucher.id)).toBeUndefined();
    expect(draft.accountView(account.id)!.transactions).toHaveLength(0);
    expect(draft.ledgerView(ledger.id)!.transactions).toHaveLength(0);
    expect(draft.accountView(account.id)!.balance).toBe(0);
  });

  it("updateSimpleVoucher moves the secondary leg when the counterparty changes", () => {
    const draft = makeDraft();
    const account = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
    const oldLedger = draft.createLedger({ name: "Old", group: CAPITAL_ACCOUNT_GROUP_ID });
    const newLedger = draft.createLedger({ name: "New", group: CAPITAL_ACCOUNT_GROUP_ID });
    const voucher = draft.createSimpleVoucher({
      amount: 100,
      date: new Date(2024, 4, 8),
      type: "DR",
      particular: "shift",
      primaryBook: account.id,
      primaryBookType: "account-book",
      secondaryBook: oldLedger.id,
      secondaryBookType: "ledger-book",
    });
    draft.updateSimpleVoucher(voucher, {
      amount: 100,
      date: new Date(2024, 4, 8),
      type: "DR",
      particular: "shift",
      secondaryBook: newLedger.id,
      secondaryBookType: "ledger-book",
    });
    expect(draft.ledgerView(oldLedger.id)!.transactions).toHaveLength(0);
    expect(draft.ledgerView(newLedger.id)!.transactions).toHaveLength(1);
    expect(draft.ledgerView(newLedger.id)!.transactions[0].type).toBe("DR");
  });

  it("updateSimpleVoucher reorders when the date moves earlier", () => {
    const draft = makeDraft();
    const account = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
    const ledger = draft.createLedger({ name: "Party", group: CAPITAL_ACCOUNT_GROUP_ID });
    draft.createSimpleVoucher({
      amount: 50,
      date: new Date(2024, 4, 20),
      type: "CR",
      particular: "later",
      primaryBook: account.id,
      primaryBookType: "account-book",
      secondaryBook: ledger.id,
      secondaryBookType: "ledger-book",
    });
    const voucher = draft.createSimpleVoucher({
      amount: 20,
      date: new Date(2024, 4, 25),
      type: "CR",
      particular: "move me",
      primaryBook: account.id,
      primaryBookType: "account-book",
      secondaryBook: ledger.id,
      secondaryBookType: "ledger-book",
    });
    draft.updateSimpleVoucher(voucher, {
      amount: 20,
      date: new Date(2024, 4, 5),
      type: "CR",
      particular: "move me",
      secondaryBook: ledger.id,
      secondaryBookType: "ledger-book",
    });
    const rows = draft.accountView(account.id)!.transactions;
    expect(rows.map((row) => row.particular)).toEqual(["move me", "later"]);
    expect(rows[0].nextBalance).toBe(20);
    expect(rows[1].nextBalance).toBe(70);
  });

  it("does not post capital or capital-category specials onto books", () => {
    const draft = makeDraft();
    const ledger = draft.createLedger({ name: "Cap", group: CAPITAL_ACCOUNT_GROUP_ID });
    draft.upsertCapitalOpen(800, new Date(2024, 3, 1));
    draft.createSpecialVoucher({
      amount: 50,
      date: new Date(2024, 4, 1),
      type: "CR",
      particular: "carry",
      primaryBook: ledger.id,
      primaryBookType: "ledger-book",
      transacionCategory: "carry",
    });
    const openId = Object.values(draft.data.vouchers).find(
      (v) => v.transacionCategory === "open"
    )!.id;
    expect(draft.data.entries["capital"]).toBeUndefined();
    expect(
      Object.values(draft.data.entries).some((rows) => rows.some((row) => row.id === openId))
    ).toBe(false);
    expect(draft.ledgerView(ledger.id)!.transactions).toHaveLength(1);
  });

  it("upsertCapitalOpen zero removes opening and clears capitalBackForward", () => {
    const draft = makeDraft();
    draft.upsertCapitalOpen(500, new Date(2024, 3, 1));
    expect(Object.values(draft.data.vouchers).filter((v) => v.transacionCategory === "open")).toHaveLength(1);
    draft.upsertCapitalOpen(0, new Date(2024, 3, 1));
    expect(Object.values(draft.data.vouchers).filter((v) => v.transacionCategory === "open")).toHaveLength(0);
    expect(draft.data.header.capitalBackForward).toBe(0);
  });

  it("rejects mutations when the year is locked", () => {
    const draft = makeDraft();
    draft.data.header = { ...draft.data.header, locked: true };
    expect(() =>
      draft.createAccount({ name: "X", group: BALANCE_SHEET_GROUP_ID })
    ).toThrow("This year is locked.");
  });

  it("moveEntry keeps the opening balance first", () => {
    const draft = makeDraft();
    const account = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
    const ledger = draft.createLedger({ name: "Party", group: CAPITAL_ACCOUNT_GROUP_ID });
    const date = new Date(2024, 3, 1);
    draft.createSpecialVoucher({
      primaryBook: account.id,
      primaryBookType: "account-book",
      transacionCategory: "open",
      type: "CR",
      amount: 100,
      date,
      particular: "Opening balance",
    });
    draft.createSimpleVoucher({
      amount: 10,
      date,
      type: "CR",
      particular: "one",
      primaryBook: account.id,
      primaryBookType: "account-book",
      secondaryBook: ledger.id,
      secondaryBookType: "ledger-book",
    });
    const names = () => draft.accountView(account.id)!.transactions.map((row) => row.particular);
    expect(names()).toEqual(["Opening balance", "one"]);
    draft.moveEntry(account.id, "account-book", draft.accountView(account.id)!.transactions[1], -1);
    expect(names()).toEqual(["Opening balance", "one"]);
    draft.moveEntry(account.id, "account-book", draft.accountView(account.id)!.transactions[0], 1);
    expect(names()).toEqual(["Opening balance", "one"]);
  });

  it("keeps no crumbs of a paisa: what comes to nothing is zero", () => {
    const { draft, account, add } = withCash();
    [0.1, 0.2].forEach((amount) => add("in", new Date(2024, 4, 1), "CR", amount));
    add("out", new Date(2024, 4, 2), "DR", 0.3);
    expect(draft.accountView(account.id)!.balance).toBe(0);
    expect(draft.accountView(account.id)!.transactions.map((row) => row.nextBalance)).toEqual([0.1, 0.3, 0]);
  });

  it("goes by the day alone: an entry saved with a time stands where it was typed", () => {
    const { draft, account, add } = withCash();
    const names = () => draft.accountView(account.id)!.transactions.map((row) => row.particular);
    const first = add("first", new Date(2024, 4, 1, 15, 42));
    add("second", new Date(2024, 4, 1));
    add("later", new Date(2024, 4, 2));
    add("third", new Date(2024, 4, 1));
    expect(names()).toEqual(["first", "second", "third", "later"]);
    // Deleted and brought back, it has its place again.
    draft.restoreVoucher(draft.takeVoucher(first));
    expect(names()).toEqual(["first", "second", "third", "later"]);
  });

  it("moveEntry ignores out-of-bounds swaps", () => {
    const draft = makeDraft();
    const account = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
    const ledger = draft.createLedger({ name: "Party", group: CAPITAL_ACCOUNT_GROUP_ID });
    draft.createSimpleVoucher({
      amount: 10,
      date: new Date(2024, 4, 1),
      type: "CR",
      particular: "one",
      primaryBook: account.id,
      primaryBookType: "account-book",
      secondaryBook: ledger.id,
      secondaryBookType: "ledger-book",
    });
    draft.createSimpleVoucher({
      amount: 20,
      date: new Date(2024, 4, 2),
      type: "CR",
      particular: "two",
      primaryBook: account.id,
      primaryBookType: "account-book",
      secondaryBook: ledger.id,
      secondaryBookType: "ledger-book",
    });
    const first = draft.accountView(account.id)!.transactions[0];
    draft.moveEntry(account.id, "account-book", first, -1);
    expect(draft.accountView(account.id)!.transactions.map((r) => r.particular)).toEqual([
      "one",
      "two",
    ]);
    draft.moveEntry(account.id, "account-book", draft.accountView(account.id)!.transactions[1], 1);
    expect(draft.accountView(account.id)!.transactions.map((r) => r.particular)).toEqual([
      "one",
      "two",
    ]);
  });

  it("deleteGroup reassigns member books to a fallback group", () => {
    const draft = makeDraft();
    const child = draft.createGroup({
      name: "Banks",
      type: "Account",
      group: BALANCE_SHEET_GROUP_ID,
      summarize: false,
    });
    const account = draft.createAccount({ name: "HDFC", group: child.id });
    draft.deleteGroup(child.id);
    expect(draft.data.groups[child.id]).toBeUndefined();
    expect(draft.accountView(account.id)!.group).toBe(BALANCE_SHEET_GROUP_ID);
  });

  it("convertLedgerToAccount reconciles counterparty DR/CR on simple vouchers", () => {
    const draft = makeDraft();
    const ledger = draft.createLedger({ name: "Was ledger", group: CAPITAL_ACCOUNT_GROUP_ID });
    const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID });
    draft.createSimpleVoucher({
      amount: 60,
      date: new Date(2024, 4, 4),
      type: "CR",
      particular: "recv",
      primaryBook: bank.id,
      primaryBookType: "account-book",
      secondaryBook: ledger.id,
      secondaryBookType: "ledger-book",
    });
    draft.convertLedgerToAccount(ledger.id, BALANCE_SHEET_GROUP_ID);
    const bankRows = draft.accountView(bank.id)!.transactions;
    const converted = draft.accountView(ledger.id)!;
    expect(converted.recordType).toBe("account-book");
    expect(bankRows[0].secondaryBookType).toBe("account-book");
    expect(bankRows[0].type).toBe("CR");
    expect(converted.transactions[0].type).toBe("DR");
  });

  it("does not dirty unloaded book entries when posting on another book", () => {
    const draft = makeDraft();
    const a = draft.createAccount({ name: "A", group: BALANCE_SHEET_GROUP_ID });
    const b = draft.createAccount({ name: "B", group: BALANCE_SHEET_GROUP_ID });
    const ledger = draft.createLedger({ name: "L", group: CAPITAL_ACCOUNT_GROUP_ID });
    draft.createSimpleVoucher({
      amount: 5,
      date: new Date(2024, 4, 1),
      type: "CR",
      particular: "on-b",
      primaryBook: b.id,
      primaryBookType: "account-book",
      secondaryBook: ledger.id,
      secondaryBookType: "ledger-book",
    });
    delete draft.data.entries[b.id];
    delete draft.data.entriesLoaded[b.id];
    draft.dirty.entries.delete(b.id);

    draft.createSimpleVoucher({
      amount: 10,
      date: new Date(2024, 4, 2),
      type: "CR",
      particular: "on-a",
      primaryBook: a.id,
      primaryBookType: "account-book",
      secondaryBook: ledger.id,
      secondaryBookType: "ledger-book",
    });
    expect(draft.dirty.entries.has(b.id)).toBe(false);
  });

  it("mergeLedgers orders same-day rows from two ledgers by voucher id", () => {
    const draft = makeDraft();
    const source = draft.createLedger({ name: "Src", group: CAPITAL_ACCOUNT_GROUP_ID });
    const target = draft.createLedger({ name: "Dst", group: CAPITAL_ACCOUNT_GROUP_ID });
    const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID });
    const day = new Date(2024, 4, 10);
    draft.createSimpleVoucher({
      amount: 20,
      date: day,
      type: "CR",
      particular: "target-row",
      primaryBook: target.id,
      primaryBookType: "ledger-book",
      secondaryBook: bank.id,
      secondaryBookType: "account-book",
    });
    draft.createSimpleVoucher({
      amount: 10,
      date: day,
      type: "CR",
      particular: "source-row",
      primaryBook: source.id,
      primaryBookType: "ledger-book",
      secondaryBook: bank.id,
      secondaryBookType: "account-book",
    });
    draft.mergeLedgers(source.id, target.id);
    const merged = draft.ledgerView(target.id)!.transactions;
    const byId = [...merged].sort((left, right) => left.id.localeCompare(right.id));
    expect(merged.map((row) => row.id)).toEqual(byId.map((row) => row.id));
    expect(merged.map((row) => row.particular)).toEqual(
      byId.map((row) => row.particular)
    );
  });

  it("mergeLedgers keeps same-day entries ordered by serial", () => {
    const draft = makeDraft();
    const source = draft.createLedger({ name: "Src", group: CAPITAL_ACCOUNT_GROUP_ID });
    const target = draft.createLedger({ name: "Dst", group: CAPITAL_ACCOUNT_GROUP_ID });
    const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID });
    const day = new Date(2024, 4, 10);
    draft.createSimpleVoucher({
      amount: 10,
      date: day,
      type: "CR",
      particular: "first",
      primaryBook: source.id,
      primaryBookType: "ledger-book",
      secondaryBook: bank.id,
      secondaryBookType: "account-book",
    });
    draft.createSimpleVoucher({
      amount: 30,
      date: day,
      type: "CR",
      particular: "second",
      primaryBook: source.id,
      primaryBookType: "ledger-book",
      secondaryBook: bank.id,
      secondaryBookType: "account-book",
    });
    draft.mergeLedgers(source.id, target.id);
    const merged = draft.ledgerView(target.id)!.transactions;
    expect(merged.map((row) => row.particular)).toEqual(["first", "second"]);
    expect(merged[0].serial).toBe(1);
    expect(merged[1].serial).toBe(2);
    expect(draft.ledgerView(target.id)!.balance).toBe(40);
  });

  it("mergeLedgers drops vouchers that mention both ledgers before merging", () => {
    const draft = makeDraft();
    const source = draft.createLedger({ name: "A", group: CAPITAL_ACCOUNT_GROUP_ID });
    const target = draft.createLedger({ name: "B", group: CAPITAL_ACCOUNT_GROUP_ID });
    draft.createSimpleVoucher({
      amount: 15,
      date: new Date(2024, 4, 1),
      type: "DR",
      particular: "internal",
      primaryBook: source.id,
      primaryBookType: "ledger-book",
      secondaryBook: target.id,
      secondaryBookType: "ledger-book",
    });
    draft.createSimpleVoucher({
      amount: 5,
      date: new Date(2024, 4, 2),
      type: "CR",
      particular: "on source",
      primaryBook: source.id,
      primaryBookType: "ledger-book",
      secondaryBook: target.id,
      secondaryBookType: "ledger-book",
    });
    const ids = Object.values(draft.data.vouchers).map((v) => v.id);
    expect(ids).toHaveLength(2);
    draft.mergeLedgers(source.id, target.id);
    expect(Object.values(draft.data.vouchers)).toHaveLength(0);
    expect(draft.ledgerView(target.id)!.transactions).toHaveLength(0);
  });

  it("allows zero-amount simple vouchers without throwing", () => {
    const draft = makeDraft();
    const account = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
    const ledger = draft.createLedger({ name: "Party", group: CAPITAL_ACCOUNT_GROUP_ID });
    draft.createSimpleVoucher({
      amount: 0,
      date: new Date(2024, 4, 1),
      type: "CR",
      particular: "noop",
      primaryBook: account.id,
      primaryBookType: "account-book",
      secondaryBook: ledger.id,
      secondaryBookType: "ledger-book",
    });
    expect(draft.accountView(account.id)!.balance).toBe(0);
    expect(draft.accountView(account.id)!.transactionCount).toBe(1);
  });
});
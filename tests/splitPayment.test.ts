import { describe, expect, it } from "vitest";
import { matchStatement } from "@/core/bank/matchStatement";
import type { BankLine } from "@/core/bank/parseStatement";
import type { BookEntry, SimpleVoucher } from "@/core/voucher/_schema";
import { joinSplits, partsWith, readSplit, shareOut, splitNotes, wholeOf, writeSplit } from "@/core/voucher/split";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

const on = new Date(2024, 4, 5);

function year() {
  const draft = makeDraft();
  const account = (name: string) => draft.createAccount({ name, group: BALANCE_SHEET_GROUP_ID }).id;
  const ledger = (name: string) => draft.createLedger({ name, group: CAPITAL_ACCOUNT_GROUP_ID }).id;
  const books = { bank: account("Bank"), cash: account("Cash"), loan: account("Car Loan"), interest: ledger("Interest"), fees: ledger("Fees"), tds: ledger("TDS"), party: ledger("Gupta") };
  return { draft, books, rows: (id: string) => (draft.accountView(id) ?? draft.ledgerView(id))!.transactions as BookEntry[] };
}
const kinds = { bank: "account-book", cash: "account-book", loan: "account-book", interest: "ledger-book", fees: "ledger-book", tds: "ledger-book", party: "ledger-book" } as const;

describe("sharing one payment out", () => {
  const part = (amountText: string, less = false) => ({ amountText, less });

  it("gives what is left to the line without an amount", () => {
    expect(shareOut(12350, [part("8000"), part("")])).toEqual({ total: 12350, amounts: [8000, 4350], left: 0 });
    expect(shareOut(100, [part("33.33"), part("33.33"), part("")])).toEqual({ total: 100, amounts: [33.33, 33.33, 33.34], left: 0 });
  });

  it("says how much is left or too much", () => {
    expect(shareOut(12350, [part("8000"), part("4000")]).left).toBe(350);
    expect(shareOut(12350, [part("8000"), part("5000")]).left).toBe(-650);
    // Two empty lines: only the last takes the rest, the other still needs an amount.
    expect(shareOut(100, [part(""), part("60"), part("")])).toEqual({ total: 100, amounts: [null, 60, 40], left: 0 });
  });

  it("adds the lines up when the whole amount is not typed", () => {
    expect(shareOut(null, [part("8000"), part("4,350")])).toEqual({ total: 12350, amounts: [8000, 4350], left: 0 });
    expect(shareOut(null, [part("8000"), part("")])).toEqual({ total: null, amounts: [8000, null], left: 0 });
  });

  it("takes off what was held back: fees of 50,000 less TDS", () => {
    expect(shareOut(45000, [part("50000"), part("5000", true)])).toEqual({ total: 45000, amounts: [50000, -5000], left: 0 });
    // The empty line takes the rest on whichever side it falls.
    expect(shareOut(45000, [part("50000"), part("")])).toEqual({ total: 45000, amounts: [50000, -5000], left: 0 });
    expect(shareOut(45000, [part("50000"), part("-5000")])).toEqual({ total: 45000, amounts: [50000, -5000], left: 0 });
  });

  it("gives what is left to a line on its own side", () => {
    const held = part("", true);
    // The line for TDS is still empty: the money goes to the fees, not to it.
    expect(shareOut(45000, [part(""), held]).amounts).toEqual([45000, null]);
    expect(shareOut(45000, [part(""), part("5000", true)])).toEqual({ total: 45000, amounts: [50000, -5000], left: 0 });
    expect(shareOut(45000, [part("50000"), held, part("")]).amounts).toEqual([50000, -5000, null]);
    // Only a line for what is taken off is empty, but there is more to give: it is left.
    expect(shareOut(45000, [part("40000"), held])).toEqual({ total: 45000, amounts: [40000, null], left: 5000 });
  });
});

describe("a payment in several books", () => {
  const save = (type: "CR" | "DR", book: keyof typeof kinds, parts: [keyof typeof kinds, number][], before: SimpleVoucher[] = []) => {
    const made = year();
    const write = (list: typeof parts, old: SimpleVoucher[], ids: (string | undefined)[] = []) =>
      writeSplit(made.draft, old, {
        split: "one", date: on, type, book: made.books[book], bookType: kinds[book], reference: "UTR 9",
        parts: list.map(([name, amount], i) => ({ id: ids[i], book: made.books[name], bookType: kinds[name], amount, particular: "EMI" })),
      });
    write(parts, before);
    return { ...made, write };
  };

  it("puts one entry in each book, and takes the whole from the bank", () => {
    const { rows, books } = save("DR", "bank", [["loan", 8000], ["interest", 4350]]);
    expect(rows(books.bank).map((row) => [row.type, row.amount, row.split, row.reference])).toEqual([["DR", 8000, "one", "UTR 9"], ["DR", 4350, "one", "UTR 9"]]);
    expect(rows(books.bank)[1].nextBalance).toBe(-12350);
    expect(rows(books.loan)[0]).toMatchObject({ type: "CR", amount: 8000, split: "one" });
    expect(rows(books.interest)[0]).toMatchObject({ type: "DR", amount: 4350, split: "one" });
  });

  it("puts what was held back on the other side", () => {
    const { rows, books } = save("CR", "bank", [["fees", 50000], ["tds", -5000]]);
    expect(rows(books.bank)[1].nextBalance).toBe(45000);
    expect(rows(books.fees)[0]).toMatchObject({ type: "CR", amount: 50000 });
    expect(rows(books.tds)[0]).toMatchObject({ type: "DR", amount: 5000 });
  });

  it("reads it back as one payment, from any of its books", () => {
    const { rows, books } = save("CR", "bank", [["fees", 50000], ["tds", -5000]]);
    const parts = partsWith(rows(books.bank)[1], rows(books.bank));
    expect(readSplit(parts)).toEqual({
      book: books.bank, bookType: "account-book", type: "CR", total: 45000,
      parts: [
        { id: parts[0].id, book: books.fees, bookType: "ledger-book", amount: 50000, particular: "EMI" },
        { id: parts[1].id, book: books.tds, bookType: "ledger-book", amount: -5000, particular: "EMI" },
      ],
    });
  });

  it("reads a party's payment that came partly in cash and partly in the bank", () => {
    // The party's ledger is the book they share, though each entry stands under its account.
    const { rows, books } = save("CR", "party", [["bank", 6000], ["cash", 4000]]);
    expect(readSplit(partsWith(rows(books.party)[0], rows(books.party)))).toMatchObject({ book: books.party, type: "CR", total: 10000, parts: [{ book: books.bank, amount: 6000 }, { book: books.cash, amount: 4000 }] });
    expect(rows(books.bank)[0]).toMatchObject({ type: "CR", amount: 6000 });
  });

  it("is found whole from any of its entries, whichever book that is opened in", () => {
    const { draft, rows, books } = save("DR", "bank", [["loan", 8000], ["interest", 4350]]);
    draft.createSimpleVoucher({ amount: 9, date: on, type: "DR", particular: undefined, reference: undefined, split: undefined, primaryBook: books.bank, primaryBookType: "account-book", secondaryBook: books.fees, secondaryBookType: "ledger-book" });
    const parts = rows(books.bank).filter((row) => row.split).map((row) => row.id);
    [rows(books.loan)[0], rows(books.interest)[0], rows(books.bank)[0]].forEach((entry) => expect(wholeOf(entry, rows).map((row) => row.id)).toEqual(parts));
    // An ordinary entry is no part of anything.
    expect(wholeOf(rows(books.fees)[0], rows)).toEqual([]);
  });

  it("changes all its entries together, adds and removes lines", () => {
    const { draft, rows, books, write } = save("DR", "bank", [["loan", 8000], ["interest", 4350]]);
    const old = partsWith(rows(books.bank)[0], rows(books.bank)) as SimpleVoucher[];
    draft.setVoucherBills(old[1].id, [{ path: "p", name: "n", size: 1, contentType: "image/png" }]);
    // Interest goes, two others come.
    write([["loan", 8100], ["fees", 250], ["tds", 4000]], partsWith(rows(books.bank)[0], rows(books.bank)) as SimpleVoucher[], [old[0].id]);
    expect(rows(books.bank).map((row) => [row.amount, row.split])).toEqual([[8100, "one"], [250, "one"], [4000, "one"]]);
    expect(rows(books.bank)[0].id).toBe(old[0].id);
    expect(rows(books.interest)).toHaveLength(0);
    // The photo was on the line that went: it stays with the payment.
    expect(rows(books.bank)[0].bills).toHaveLength(1);
    // The one that went can be brought back from the deleted entries.
    expect(draft.data.header.deletedEntries?.[0].voucher.id).toBe(old[1].id);
  });

  it("is an ordinary entry again when one line is left", () => {
    const { rows, books, write } = save("DR", "bank", [["loan", 8000], ["interest", 4350]]);
    const old = partsWith(rows(books.bank)[0], rows(books.bank)) as SimpleVoucher[];
    write([["loan", 12350]], old, [old[0].id]);
    expect(rows(books.bank)).toHaveLength(1);
    expect(rows(books.bank)[0].split).toBeFalsy();
  });

  it("keeps each line's own narration unless a new one is given", () => {
    const { draft, rows, books } = save("DR", "bank", [["loan", 8000], ["interest", 4350]]);
    const old = partsWith(rows(books.bank)[0], rows(books.bank)) as SimpleVoucher[];
    writeSplit(draft, old, { split: "one", date: new Date(2024, 4, 6), type: "DR", book: books.bank, bookType: "account-book", reference: undefined,
      parts: [{ id: old[0].id, book: books.loan, bookType: "account-book", amount: 8000, particular: "principal" }, { id: old[1].id, book: books.interest, bookType: "ledger-book", amount: 4350, particular: "interest" }] });
    expect(rows(books.bank).map((row) => row.particular)).toEqual(["principal", "interest"]);
    expect(rows(books.interest)[0].date).toEqual(rows(books.bank)[0].date);
  });
});

describe("the order of a payment's entries", () => {
  it("stays as typed, one after the other, on a new day and with a line added", () => {
    const { draft, books, rows } = year();
    const one = (amount: number, date: Date) =>
      draft.createSimpleVoucher({ amount, date, type: "DR", particular: "other", reference: undefined, split: undefined, primaryBook: books.bank, primaryBookType: "account-book", secondaryBook: books.fees, secondaryBookType: "ledger-book" });
    const pay = (date: Date, parts: [string, number][]) => {
      const before = rows(books.bank).filter((row) => row.split) as SimpleVoucher[];
      writeSplit(draft, before, { split: "s", date, type: "DR", book: books.bank, bookType: "account-book", parts: parts.map(([particular, amount], i) => ({ id: before[i]?.id, book: [books.loan, books.interest, books.tds][i], bookType: i ? "ledger-book" : "account-book", amount, particular })) });
    };
    const day = (date: number) => new Date(2024, 4, date);
    pay(day(5), [["a", 1], ["b", 2]]);
    one(10, day(5));
    one(20, day(6));
    const names = () => rows(books.bank).map((row) => (row.split ? row.particular : row.amount));
    pay(day(5), [["a", 1], ["b", 2], ["c", 3]]);
    expect(names()).toEqual(["a", "b", "c", 10, 20]);
    pay(day(6), [["a", 1], ["b", 2], ["c", 3]]);
    expect(names()).toEqual([10, 20, "a", "b", "c"]);
    pay(day(5), [["a", 1], ["b", 2], ["c", 3]]);
    expect(names()).toEqual([10, "a", "b", "c", 20]);
    expect(rows(books.bank).map((row) => row.serial)).toEqual([1, 2, 3, 4, 5]);
    expect(rows(books.bank).at(-1)!.nextBalance).toBe(-36);
  });
});

describe("a split payment elsewhere", () => {
  const row = (id: string, type: "CR" | "DR", amount: number, split?: string, date = on) =>
    ({ id, type, amount, split, date, serial: 1, transacionCategory: "simple", primaryBook: "bank", secondaryBook: id, nextBalance: 0, prevBalance: 0 }) as unknown as BookEntry;

  it("is one line on the bank statement", () => {
    const joined = joinSplits([row("a", "DR", 8000, "one"), row("x", "DR", 500), row("b", "DR", 4350, "one"), row("f", "CR", 50000, "two"), row("t", "DR", 5000, "two")]);
    expect(joined.map((item) => [item.type, item.amount, item.parts?.length])).toEqual([["DR", 12350, 2], ["DR", 500, undefined], ["CR", 45000, 2]]);
    const line = (id: string, type: "CR" | "DR", amount: number): BankLine => ({ id, type, amount, description: "", date: on });
    const result = matchStatement([line("1", "DR", 12350), line("2", "CR", 45000)], joined);
    expect(result.matched).toHaveLength(2);
    expect(result.missing).toHaveLength(0);
    expect(result.extra.map((item) => item.id)).toEqual(["x"]);
  });

  it("is not joined when one of its entries was moved to another day", () => {
    expect(joinSplits([row("a", "DR", 8000, "one"), row("b", "DR", 4350, "one", new Date(2024, 4, 9))]).map((item) => item.amount)).toEqual([8000, 4350]);
  });

  it("says on each entry that it is a part, and of how much", () => {
    const notes = splitNotes([row("a", "DR", 8000, "one"), row("x", "DR", 500), row("b", "DR", 4350, "one"), row("lone", "DR", 90, "three")]);
    expect(notes.get("a")).toBe("part of ₹12,350.00");
    expect(notes.get("b")).toBe("part of ₹12,350.00");
    expect(notes.get("x")).toBeUndefined();
    // In the other book only this part stands.
    expect(notes.get("lone")).toBe("part of a payment");
  });
});

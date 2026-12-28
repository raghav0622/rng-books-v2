import { describe, expect, it } from "vitest";
import type { BookEntry, SimpleVoucher, Twin } from "@/core/voucher/_schema";
import type { YearDraft } from "@/core/year/draft";
import { bookFor, inBoth, lastTwin, saveTwin, typeThere, twinNotes, writeTwin } from "@/core/voucher/twin";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

const on = new Date(2024, 4, 5);
const bank = { id: "bank", bookType: "account-book", money: true } as const;
const cash = { id: "cash", bookType: "account-book", money: true } as const;
const loan = { id: "loan", bookType: "account-book", money: false } as const;
const party = { id: "party", bookType: "ledger-book", money: false } as const;
const rent = { id: "rent", bookType: "ledger-book", money: false } as const;

describe("the same payment in the other company", () => {
  it("comes into its bank when it goes out of the one here", () => {
    expect(typeThere("DR", [bank, party], [bank, party])).toBe("CR");
    expect(typeThere("CR", [bank, party], [bank, party])).toBe("DR");
    expect(typeThere("DR", [bank, party], [cash, party])).toBe("CR");
  });

  it("knows a loan that is an account here", () => {
    // Bank down, loan given up: there the bank goes up.
    expect(typeThere("DR", [bank, loan], [bank, party])).toBe("CR");
    expect(typeThere("DR", [bank, loan], [bank, loan])).toBe("CR");
  });

  it("goes by the money, whichever book was picked first", () => {
    // Typed in the party's book: it goes down with the bank.
    expect(typeThere("DR", [party, bank], [bank, party])).toBe("CR");
    // A loan account goes up when the bank goes down.
    expect(typeThere("CR", [loan, bank], [bank, party])).toBe("CR");
    // The party picked first there: a ledger goes up with its bank, a loan account goes down.
    expect(typeThere("DR", [bank, party], [party, bank])).toBe("CR");
    expect(typeThere("DR", [bank, party], [loan, bank])).toBe("DR");
  });

  it("is payable there what is receivable here, without any money", () => {
    // Rent due: the firm owes it here (an account, up), there it is owed to us (a ledger, up).
    expect(typeThere("CR", [loan, rent], [party, rent])).toBe("CR");
    expect(typeThere("CR", [loan, rent], [loan, rent])).toBe("DR");
  });
});

describe("the book that stands for the other company", () => {
  const books = ["Asha Sharma (loan)", "Ramesh Sharma", "HDFC Bank", "Sharma Traders", "Rent"].map((name) => ({ id: name, name }));
  const found = (company: string, list = books) => bookFor(company, list)?.name;

  it("is found by its name", () => {
    expect(found("Asha Sharma")).toBe("Asha Sharma (loan)");
    expect(found("Sharma Traders Pvt Ltd")).toBe("Sharma Traders");
    expect(found("Ramesh Sharma HUF", [{ id: "a", name: "Sharma HUF A/c" }, { id: "b", name: "Sharma Traders" }])).toBe("Sharma HUF A/c");
  });

  it("is not guessed from a part of the name", () => {
    expect(found("Gupta Sharma")).toBeUndefined();
    expect(found("Asha Verma")).toBeUndefined();
    // Words any company may have say nothing.
    expect(found("Bank Loan Company", [{ id: "a", name: "HDFC Bank Loan" }])).toBeUndefined();
  });

  it("is the closest one when several fit", () => {
    expect(found("Ramesh Sharma HUF", [{ id: "a", name: "HUF" }, { id: "b", name: "Ramesh Sharma HUF" }, { id: "c", name: "Sharma" }])).toBe("Ramesh Sharma HUF");
  });
});

describe("writing it", () => {
  const year = () => {
    const draft = makeDraft();
    const own = draft.createAccount({ name: "HUF Bank", group: BALANCE_SHEET_GROUP_ID }).id;
    const other = draft.createLedger({ name: "Asha", group: CAPITAL_ACCOUNT_GROUP_ID }).id;
    return { draft, own, other, rows: (id: string) => (draft.accountView(id) ?? draft.ledgerView(id))!.transactions as BookEntry[] };
  };
  const fields = (books: { own: string; other: string }, more = {}) =>
    ({ date: on, amount: 50000, type: "CR", particular: "Loan", primaryBook: books.own, primaryBookType: "account-book", secondaryBook: books.other, secondaryBookType: "ledger-book", twin: { year: "self", id: "here" }, ...more }) as const;

  it("makes the entry with the one it belongs to, on both its rows", () => {
    const books = year();
    writeTwin(books.draft, "there", fields(books));
    expect(books.rows(books.own)[0]).toMatchObject({ id: "there", type: "CR", amount: 50000, twin: { year: "self", id: "here" } });
    expect(books.rows(books.other)[0]).toMatchObject({ id: "there", type: "CR", twin: { year: "self", id: "here" } });
  });

  it("changes it when it is there, and can cut the tie", () => {
    const books = year();
    writeTwin(books.draft, "there", fields(books));
    writeTwin(books.draft, "there", fields(books, { amount: 45000 }));
    expect(books.rows(books.own)).toHaveLength(1);
    expect(books.rows(books.own)[0]).toMatchObject({ amount: 45000, twin: { id: "here" } });
    // An ordinary edit does not lose the other company's entry.
    const { twin: _twin, ...plain } = fields(books, { amount: 1 });
    books.draft.updateSimpleVoucher(books.draft.getVoucher("there") as never, plain);
    expect(books.rows(books.own)[0]).toMatchObject({ amount: 1, twin: { id: "here" } });
    books.draft.updateSimpleVoucher(books.draft.getVoucher("there") as never, { ...plain, twin: undefined });
    expect(books.rows(books.own)[0].twin ?? null).toBeNull();
  });

  it("finds the last one made with a book", () => {
    const row = (id: string, day: number, other: string, twin?: Twin) => ({ id, date: new Date(2024, 4, day), primaryBook: "bank", secondaryBook: other, twin });
    const rows = [row("a", 1, "huf", { year: "y2", id: "x1" }), row("b", 9, "huf", { year: "y2", id: "x2" }), row("c", 12, "huf"), row("d", 20, "firm", { year: "y3", id: "x3" })];
    expect(lastTwin(rows, "huf")).toEqual({ year: "y2", id: "x2" });
    expect(lastTwin(rows, "nobody")).toBeUndefined();
  });

  it("says on a row where else it is", () => {
    const names = new Map([["y2", "Sharma HUF"]]);
    const notes = twinNotes([{ id: "a", twin: { year: "y2", id: "x" } }, { id: "b" }, { id: "c", twin: { year: "gone", id: "x" } }], names);
    expect(Array.from(notes)).toEqual([["a", "also in Sharma HUF"], ["c", "also in another company"]]);
  });
});

describe("both or none", () => {
  const steps = (fail?: "there" | "here") => {
    const log: string[] = [];
    const step = (name: string) => async () => {
      log.push(name);
      if (name === fail) throw new Error(name);
    };
    return { log, run: () => inBoth(step("there"), step("back"), step("here")) };
  };

  it("writes there first, then here", async () => {
    const { log, run } = steps();
    await run();
    expect(log).toEqual(["there", "here"]);
  });

  it("writes nothing here when the other company says no", async () => {
    const { log, run } = steps("there");
    await expect(run()).rejects.toThrow("there");
    expect(log).toEqual(["there"]);
  });

  it("takes it back there when it cannot be written here", async () => {
    const { log, run } = steps("here");
    await expect(run()).rejects.toThrow("here");
    expect(log).toEqual(["there", "here", "back"]);
  });
});

describe("saving an entry with its twin", () => {
  /** A company's year: `mutate` as the app has it, all or nothing. */
  const company = (yearId: string) => {
    const draft = makeDraft();
    const own = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID }).id;
    const other = draft.createLedger({ name: "The other one", group: CAPITAL_ACCOUNT_GROUP_ID }).id;
    const rows = () => draft.accountView(own)!.transactions as (BookEntry & { twin?: Twin })[];
    const year = {
      yearId,
      refuse: false,
      mutate: async (fn: (draft: YearDraft) => void | Promise<void>) => {
        if (year.refuse) throw new Error("locked");
        await fn(draft);
      },
      getVoucher: (id: string) => draft.getVoucher(id),
    };
    const fields = (type: "CR" | "DR", amount: number, twin?: Twin) =>
      ({ date: on, amount, type, particular: "Loan", primaryBook: own, primaryBookType: "account-book" as const, secondaryBook: other, secondaryBookType: "ledger-book" as const, twin });
    return { year, rows, fields, has: () => rows().map((row) => [row.type, row.amount, row.twin?.id ? row.twin.year : null]) };
  };
  const self = () => {
    const mine = company("self");
    return {
      ...mine,
      make: (amount: number, id = "here") => (twin?: Twin) => mine.year.mutate((draft) => void draft.createSimpleVoucher(mine.fields("DR", amount, twin), id)),
      change: (amount: number) => (twin?: Twin) => mine.year.mutate((draft) => draft.updateSimpleVoucher(draft.getVoucher("here") as SimpleVoucher, mine.fields("DR", amount, twin))),
    };
  };
  const here = { year: "self", id: "here" };
  const both = async () => {
    const [mine, huf] = [self(), company("huf")];
    await saveTwin({ now: { year: huf.year, fields: huf.fields("CR", 50000, here) }, here: mine.make(50000) });
    return { mine, huf, was: { year: huf.year, entry: huf.year.getVoucher(huf.rows()[0].id) as SimpleVoucher } };
  };

  it("makes both, each knowing the other", async () => {
    const { mine, huf } = await both();
    expect(mine.has()).toEqual([["DR", 50000, "huf"]]);
    expect(huf.has()).toEqual([["CR", 50000, "self"]]);
    expect(mine.rows()[0].twin?.id).toBe(huf.rows()[0].id);
    expect(huf.rows()[0].twin?.id).toBe("here");
  });

  it("changes both", async () => {
    const { mine, huf, was } = await both();
    await saveTwin({ was, now: { year: huf.year, fields: huf.fields("CR", 45000, here) }, here: mine.change(45000) });
    expect(mine.has()).toEqual([["DR", 45000, "huf"]]);
    expect(huf.has()).toEqual([["CR", 45000, "self"]]);
  });

  it("takes it out of the other company when it is only here", async () => {
    const { mine, huf, was } = await both();
    await saveTwin({ was, now: null, here: mine.change(50000) });
    expect(mine.has()).toEqual([["DR", 50000, null]]);
    expect(huf.has()).toEqual([]);
  });

  it("moves it from one company to another", async () => {
    const { mine, huf, was } = await both();
    const firm = company("firm");
    await saveTwin({ was, now: { year: firm.year, fields: firm.fields("CR", 50000, here) }, here: mine.change(50000) });
    expect([mine.has(), huf.has(), firm.has()]).toEqual([[["DR", 50000, "firm"]], [], [["CR", 50000, "self"]]]);
  });

  it("ties one that was entered there before, and adds nothing", async () => {
    const [mine, huf] = [self(), company("huf")];
    await huf.year.mutate((draft) => void draft.createSimpleVoucher({ ...huf.fields("CR", 50000), particular: "From Asha" }, "typed"));
    const known = huf.year.getVoucher("typed") as SimpleVoucher;
    await saveTwin({ now: { year: huf.year, fields: huf.fields("CR", 50000, here), known }, here: mine.make(50000) });
    expect(huf.has()).toEqual([["CR", 50000, "self"]]);
    expect(huf.rows()[0]).toMatchObject({ id: "typed", particular: "From Asha" });
    expect(mine.rows()[0].twin?.id).toBe("typed");
  });

  it("leaves neither when one of the two is refused", async () => {
    const [mine, huf] = [self(), company("huf")];
    huf.year.refuse = true;
    await expect(saveTwin({ now: { year: huf.year, fields: huf.fields("CR", 50000, here) }, here: mine.make(50000) })).rejects.toThrow("locked");
    expect([mine.has(), huf.has()]).toEqual([[], []]);
    huf.year.refuse = false;
    mine.year.refuse = true;
    await expect(saveTwin({ now: { year: huf.year, fields: huf.fields("CR", 50000, here) }, here: mine.make(50000) })).rejects.toThrow("locked");
    expect([mine.has(), huf.has()]).toEqual([[], []]);
  });

  it("puts the old amount back there when the change is refused here", async () => {
    const { mine, huf, was } = await both();
    mine.year.refuse = true;
    await expect(saveTwin({ was, now: { year: huf.year, fields: huf.fields("CR", 45000, here) }, here: mine.change(45000) })).rejects.toThrow("locked");
    expect(huf.has()).toEqual([["CR", 50000, "self"]]);
  });

  it("does not delete there what it could not untie here", async () => {
    const { mine, huf, was } = await both();
    mine.year.refuse = true;
    await expect(saveTwin({ was, now: null, here: mine.change(50000) })).rejects.toThrow("locked");
    expect(huf.has()).toEqual([["CR", 50000, "self"]]);
  });
});

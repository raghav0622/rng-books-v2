import { describe, expect, it } from "vitest";
import type { BookEntry, BookType } from "@/core/voucher/_schema";
import {
  type Above,
  type ManyLine,
  balancesAfter,
  changeLine,
  entriesOf,
  fillDown,
  isUsed,
  newLine,
  packLines,
  problemsOf,
  removeLine,
  repeatsIn,
  sumUp,
  unpackLines,
  warningOf,
  withRoom,
} from "@/core/voucher/manyEntries";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

const day = (date: number, month = 4) => new Date(2024, month - 1, date);
const start: Above = { date: day(1), bookId: "bank", type: "CR" };
const year = { name: "2024-25", fyStart: day(1), fyEnd: new Date(2025, 2, 31) };

const books: Record<string, { id: string; name: string; recordType: string; locked?: boolean }> = {
  bank: { id: "bank", name: "Bank", recordType: "account-book" },
  cash: { id: "cash", name: "Cash", recordType: "account-book" },
  rent: { id: "rent", name: "Rent", recordType: "ledger-book" },
  old: { id: "old", name: "Old Loan", recordType: "account-book", locked: true },
};
const findBook = (id?: string | null) => (id ? books[id] : undefined) ?? null;
const line = (own: Partial<ManyLine> = {}): ManyLine => ({ ...newLine(), ...own });
const seen = (lines: ManyLine[], from = start) => fillDown(lines, from).map(({ date, bookId, type }) => [date.getDate(), bookId, type]);

describe("lines that follow the one above", () => {
  it("take over its date, its book and its side", () => {
    expect(seen([line(), line({ date: day(5), type: "DR" }), line({ bookId: "cash" }), line()])).toEqual([
      [1, "bank", "CR"],
      [5, "bank", "DR"],
      [5, "cash", "DR"],
      [5, "cash", "DR"],
    ]);
  });

  it("keep what they have once something is typed in them", () => {
    const [first, second, third] = [line({ amountText: "10" }), line(), line()];
    const typed = changeLine([first, second, third], second.key, { amountText: "500" }, start, 3);
    const moved = changeLine(typed, first.key, { date: day(9), type: "DR" }, start, 3);
    // The second was typed for the 1st. The third is empty still, and follows the second.
    expect(seen(moved)).toEqual([[9, "bank", "DR"], [1, "bank", "CR"], [1, "bank", "CR"], ]);
  });

  it("follow a change above as long as they are empty", () => {
    const lines = [line(), line(), line()];
    expect(seen(changeLine(lines, lines[0].key, { date: day(7) }, start, 3)).map(([date]) => date)).toEqual([7, 7, 7]);
  });

  it("do not take over what is no date", () => {
    const lines = [line({ date: day(4) }), line(), line()];
    const wrong = changeLine(lines, lines[0].key, { wrongDate: "45" }, start, 3);
    expect(seen(wrong).map(([date]) => date)).toEqual([4, 4, 4]);
    expect(fillDown(wrong, start).map((one) => one.wrongDate)).toEqual(["45", undefined, undefined]);
  });
});

describe("room for the next one", () => {
  it("counts a line only when there is something in it", () => {
    expect(isUsed(line())).toBe(false);
    expect(isUsed(line({ amountText: "  ", particular: " " }))).toBe(false);
    // A date alone is nothing to save.
    expect(isUsed(line({ date: day(3), bookId: "cash", type: "DR" }))).toBe(false);
    expect([line({ amountText: "5" }), line({ linkedId: "rent" }), line({ particular: "Tea" })].every(isUsed)).toBe(true);
  });

  it("always has an empty line at the end", () => {
    const lines = withRoom([], 2);
    expect(lines).toHaveLength(2);
    const typed = changeLine(lines, lines[1].key, { amountText: "5" }, start, 2);
    expect(typed).toHaveLength(3);
    expect(isUsed(typed[2])).toBe(false);
    // Nothing more comes while that one is empty.
    expect(changeLine(typed, typed[1].key, { amountText: "55" }, start, 2)).toHaveLength(3);
  });

  it("takes a line out, and leaves the others as they were typed", () => {
    const lines = [line({ date: day(2), amountText: "10" }), line({ date: day(3), amountText: "20" }), line()];
    const left = removeLine(lines, lines[0].key, 2);
    expect(left.map((one) => one.amountText)).toEqual(["20", ""]);
    expect(removeLine(left, left[0].key, 2)).toHaveLength(2);
  });
});

describe("what is wrong with a line", () => {
  const wrong = (own: Partial<ManyLine>) => problemsOf(fillDown([line(own)], start)[0], year, findBook);

  it("says nothing of a line that is empty or complete", () => {
    expect(wrong({})).toEqual({});
    expect(wrong({ linkedId: "rent", amountText: "1250*12" })).toEqual({});
  });

  it("names each box that is missing or wrong", () => {
    expect(wrong({ linkedId: "rent" })).toEqual({ amount: "Type the amount" });
    expect(wrong({ amountText: "500" })).toEqual({ linked: "Pick the linked book" });
    expect(wrong({ linkedId: "rent", amountText: "5..5" })).toEqual({ amount: "Not an amount" });
    expect(wrong({ linkedId: "rent", amountText: "10-10" })).toEqual({ amount: "More than zero" });
    expect(wrong({ linkedId: "bank", amountText: "5" })).toEqual({ linked: "Pick a different book" });
    expect(wrong({ linkedId: "rent", amountText: "5", bookId: null })).toEqual({ book: "Pick the book" });
    expect(wrong({ linkedId: "old", amountText: "5" })).toEqual({ linked: "Old Loan is locked" });
    expect(wrong({ linkedId: "rent", amountText: "5", wrongDate: "45" })).toEqual({ date: "Not a date" });
    expect(wrong({ linkedId: "rent", amountText: "5", date: new Date(2025, 3, 1) })).toEqual({ date: "Outside FY 2024-25" });
    expect(wrong({ particular: "Tea" })).toEqual({ linked: "Pick the linked book", amount: "Type the amount" });
  });
});

describe("what the lines come to", () => {
  it("counts them and adds up each side", () => {
    const lines = fillDown([line({ amountText: "1000", linkedId: "rent" }), line({ amountText: "0.1+0.2", type: "DR" }), line({ particular: "Tea" }), line()], start);
    expect(sumUp(lines)).toEqual({ count: 3, CR: 1000, DR: 0.3 });
  });

  it("knows what the book stands at after each one, also between entries that are there", () => {
    const rows = [
      { date: day(1), prevBalance: 0, nextBalance: 100 },
      { date: day(5), prevBalance: 100, nextBalance: 150 },
      { date: day(5), prevBalance: 150, nextBalance: 400 },
      { date: day(9), prevBalance: 400, nextBalance: 900 },
    ];
    const lines = fillDown(
      [
        line({ key: "late", date: day(20), amountText: "1", linkedId: "rent" }),
        line({ key: "fifth", date: day(5), amountText: "10", linkedId: "rent", type: "DR" }),
        line({ key: "sixth", date: day(6), amountText: "1000", linkedId: "rent", type: "CR" }),
        line({ key: "same", date: day(6), amountText: "5", linkedId: "rent" }),
        line({ key: "open", date: day(6), linkedId: "rent" }),
      ],
      start
    );
    expect(Array.from(balancesAfter(rows, lines))).toEqual([
      ["late", 900 - 10 + 1000 + 5 + 1],
      ["fifth", 390],
      ["sixth", 1390],
      ["same", 1395],
    ]);
  });

  it("starts from nothing in a new book, and from its opening before the first entry", () => {
    const [first] = fillDown([line({ key: "a", amountText: "7", linkedId: "rent" })], start);
    expect(balancesAfter([], [first]).get("a")).toBe(7);
    expect(balancesAfter([{ date: day(3), prevBalance: 50, nextBalance: 80 }], [first]).get("a")).toBe(57);
  });
});

describe("saving them", () => {
  const typed = fillDown(
    [
      line({ date: day(8), linkedId: "rent", amountText: "1250*2", type: "DR", particular: "  April  " }),
      line(),
      line({ linkedId: "cash", amountText: "300" }),
    ],
    start
  );

  it("makes an entry of every line that is used, in their order", () => {
    expect(entriesOf(typed, findBook)).toEqual([
      {
        key: typed[0].key,
        entry: { date: day(8), type: "DR", amount: 2500, particular: "April", primaryBook: "bank", primaryBookType: "account-book", secondaryBook: "rent", secondaryBookType: "ledger-book" },
      },
      {
        key: typed[2].key,
        entry: { date: day(8), type: "DR", amount: 300, particular: undefined, primaryBook: "bank", primaryBookType: "account-book", secondaryBook: "cash", secondaryBookType: "account-book" },
      },
    ]);
  });

  it("shows beforehand the balances the book then has", () => {
    const draft = makeDraft();
    const ids = {
      bank: draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID }).id,
      rent: draft.createLedger({ name: "Rent", group: CAPITAL_ACCOUNT_GROUP_ID }).id,
      cash: draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID }).id,
    };
    const own = (id: string | null) => (id ? ids[id as keyof typeof ids] : null);
    const find = (id?: string | null) => (id ? { id, name: id, recordType: (id === ids.rent ? "ledger-book" : "account-book") as BookType } : null);
    const rows = () => draft.accountView(ids.bank)!.transactions as BookEntry[];
    const post = (date: Date, amount: number, type: "CR" | "DR") =>
      draft.createSimpleVoucher({ date, amount, type, primaryBook: ids.bank, primaryBookType: "account-book", secondaryBook: ids.rent, secondaryBookType: "ledger-book" });
    post(day(2), 9000, "CR");
    post(day(8), 40, "DR");
    post(day(30), 1, "CR");

    const lines = fillDown(typed.map((one) => ({ ...one, bookId: ids.bank, linkedId: own(one.linkedId) })), start);
    const shown = balancesAfter(rows(), lines);
    const made = entriesOf(lines, find).map(({ key, entry }) => [key, draft.createSimpleVoucher(entry).id]);
    expect(made).toHaveLength(2);
    made.forEach(([key, id]) => expect(rows().find((row) => row.id === id)!.nextBalance).toBe(shown.get(key)));
  });

  it("finds a line that is in the books already, or twice in the list", () => {
    const saved = [
      { date: day(8), amount: 2500, type: "DR", primaryBook: "rent", primaryBookType: "ledger-book", secondaryBook: "bank", secondaryBookType: "account-book" },
      { date: day(9), amount: 300, type: "DR", primaryBook: "bank", primaryBookType: "account-book", secondaryBook: "cash", secondaryBookType: "account-book" },
    ] as unknown as BookEntry[];
    const lines = fillDown([...typed, line({ amountText: "300", linkedId: "cash" }), line({ amountText: "301" })], start);
    const found = repeatsIn(entriesOf(lines, findBook), (id) => (id === "bank" ? saved : []));
    // The other one of 300 is of another day; its twin in the list is not.
    expect(Array.from(found)).toEqual([[typed[0].key, "books"], [lines[3].key, typed[2].key]]);
  });
});

describe("the day and the warning of a line", () => {
  it("saves the day without the time it was typed at, so entries of one day stay in the order of the lines", () => {
    const lines = [line({ linkedId: "rent", amountText: "10" }), line({ date: day(3), linkedId: "rent", amountText: "20" })];
    const made = entriesOf(fillDown(lines, { ...start, date: new Date(2024, 3, 3, 15, 42) }), findBook);
    expect(made.map(({ entry }) => entry.date)).toEqual([day(3), day(3)]);
  });

  it("warns again when a repeated line was changed into another repeated one", () => {
    const warned = (amountText: string) => {
      const all = entriesOf(fillDown([{ ...line({ linkedId: "rent", amountText }), key: "a" }], start), findBook);
      return warningOf(all, repeatsIn(all, () => all.map(({ entry }) => entry)));
    };
    expect(warned("10")).toBe(warned("10"));
    expect(warned("10")).not.toBe(warned("20"));
    expect(warningOf([], new Map())).toBe("");
  });
});

describe("lines that were not saved", () => {
  it("are the same after the page was loaded again", () => {
    const lines = withRoom([line({ date: day(8), linkedId: "rent", amountText: "250", type: "DR" }), line({ wrongDate: "45", particular: "Tea" })], 2);
    const back = unpackLines(packLines(lines));
    expect(back).toEqual(lines.slice(0, 2));
    expect(fillDown(back!, start)[1].date).toEqual(day(8));
  });

  it("are left alone when there is nothing in them, or nothing readable", () => {
    expect(packLines(withRoom([], 4))).toBeNull();
    expect(unpackLines(null)).toBeNull();
    expect(unpackLines("{")).toBeNull();
    expect(unpackLines('{"v":1}')).toBeNull();
    expect(unpackLines("[]")).toBeNull();
  });
});

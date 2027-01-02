import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { accountTransfers, transferAccounts, transferPairs, transfersOf } from "@/core/book/accountTransfers";
import { fillWorkbook } from "@/core/report-excel/buildWorkbook";
import { bookSummarySides, combinedParts, combinedSummary, entryWords, groupFinder, summarySides } from "@/core/report-pdf/bookSummary";
import { yearForPeriod } from "@/core/report/periodYear";
import { assembleYear } from "@/core/year/watch";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

function sample() {
  const draft = makeDraft();
  const cash = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
  const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID });
  const food = draft.createLedger({ name: "Food", group: CAPITAL_ACCOUNT_GROUP_ID });
  const fees = draft.createLedger({ name: "Fees", group: CAPITAL_ACCOUNT_GROUP_ID });
  draft.createSpecialVoucher({ primaryBook: cash.id, primaryBookType: "account-book", transacionCategory: "open", type: "CR", amount: 1000, date: new Date(2024, 3, 1), particular: "Opening balance" } as never);
  const post = (month: number, from: string, to: string, kind: string, type: "CR" | "DR", amount: number) =>
    draft.createSimpleVoucher({ date: new Date(2024, month, 5), amount, type, primaryBook: from, primaryBookType: "account-book", secondaryBook: to, secondaryBookType: kind } as never);
  post(3, bank.id, fees.id, "ledger-book", "CR", 5000);
  post(3, cash.id, food.id, "ledger-book", "DR", 200);
  post(4, bank.id, food.id, "ledger-book", "DR", 300);
  post(4, cash.id, bank.id, "account-book", "DR", 700.1); // cash put in the bank
  post(5, cash.id, bank.id, "account-book", "CR", 50); // drawn from the bank
  const fy = assembleYear(draft.data);
  return { fy, cash, bank, food, names: new Map([...fy.accounts, ...fy.ledgers].map((b) => [b.id, b.name])) };
}

describe("several books as one", () => {
  it("adds up the books and leaves out entries between them", () => {
    const { fy, names } = sample();
    const all = combinedSummary(fy.accounts as never, "account", names);
    expect(all.left).toEqual([
      { name: "Opening balance", balance: 1000, bold: true },
      { name: "From Fees", balance: 5000 },
    ]);
    expect(all.right).toEqual([
      { name: "To Food", balance: 500 },
      { name: "Closing balance", balance: 5500, bold: true },
    ]);
    expect(all.leftTotal).toBe(all.rightTotal);
    expect(all.transfers).toBe(750.1);
    const { opening, dr, cr, closing } = all.total;
    expect(opening + dr - cr).toBeCloseTo(closing, 2);
  });

  it("balances for ledgers and for one month", () => {
    const { fy, names } = sample();
    const may = yearForPeriod(fy as never, new Date(2024, 4, 1), new Date(2024, 4, 31));
    for (const year of [fy, may]) {
      for (const part of combinedParts(year.accounts as never, year.ledgers as never)) {
        const all = combinedSummary(part.books, part.kind, names);
        expect(all.leftTotal).toBeCloseTo(all.rightTotal, 2);
        part.books.forEach((book) => {
          const one = bookSummarySides(book, names);
          expect(one.leftTotal).toBeCloseTo(one.rightTotal, 2);
        });
      }
    }
    expect(combinedParts([fy.accounts[0]] as never, [])).toEqual([]);
  });
});

describe("entries under each head", () => {
  const short = (line: { entries?: { date: Date; amount: number }[] }) =>
    line.entries?.map((entry) => [entry.date.getMonth() + 1, entryWords(entry as never), entry.amount]);

  it("says of each entry where the money came from and where it went, on both sides alike", () => {
    const { fy, names } = sample();
    const all = combinedSummary(fy.accounts as never, "account", names, true);
    // The opening and closing balances are not made of entries.
    expect(all.left.map(short)).toEqual([undefined, [[4, "From Fees to Bank", 5000]]]);
    expect(all.right.map(short)).toEqual([[[4, "From Cash to Food", 200], [5, "From Bank to Food", 300]], undefined]);
    const ledgers = combinedSummary(fy.ledgers as never, "ledger", names, true);
    expect(ledgers.left.map(short)).toEqual([[[4, "From Cash to Food", 200]], undefined]);
    // Bank got the fees and paid for food: one head, its net.
    expect(ledgers.right.map(short)).toEqual([[[4, "From Fees to Bank", 5000], [5, "From Bank to Food", -300]]]);
  });

  it("takes away an entry that went the other way", () => {
    const { cash, bank, food, names } = sample();
    const entry = (from: string, type: "CR" | "DR", amount: number, day: number) =>
      ({ primaryBook: from, primaryBookType: "account-book", secondaryBook: food.id, secondaryBookType: "ledger-book", transacionCategory: "simple", type, amount, date: new Date(2026, 0, day) });
    const sides = summarySides({
      bookId: "", kind: "account", names, opening: 0, closing: -100, withEntries: true,
      entries: [entry(bank.id, "DR", 200, 9), entry(cash.id, "CR", 100, 3)] as never,
    });
    expect(sides.right.map((line) => [line.name, line.balance, short(line)])).toEqual([
      ["To Food", 100, [[1, "From Food to Cash", -100], [1, "From Bank to Food", 200]]],
    ]);
  });

  it("adds up to the head's amount for every head, the whole year and one month", () => {
    const { fy, names } = sample();
    const may = yearForPeriod(fy as never, new Date(2024, 4, 1), new Date(2024, 4, 31));
    for (const year of [fy, may]) {
      for (const part of combinedParts(year.accounts as never, year.ledgers as never)) {
        const all = combinedSummary(part.books, part.kind, names, true);
        const heads = [...all.left, ...all.right].filter((line) => line.entries);
        expect(heads.length).toBeGreaterThan(0);
        heads.forEach((line) => expect(line.entries!.reduce((sum, entry) => sum + entry.amount, 0)).toBeCloseTo(line.balance, 2));
      }
    }
  });
});

describe("net amounts", () => {
  it("shows a book with entries both ways once, and drops one that comes to nil", () => {
    const { fy, cash, bank, food, names } = sample();
    const entry = (id: string, other: string, type: "CR" | "DR", amount: number) =>
      ({ id, primaryBook: cash.id, primaryBookType: "account-book", secondaryBook: other, secondaryBookType: "ledger-book", transacionCategory: "simple", type, amount });
    const sides = summarySides({
      bookId: cash.id, kind: "account", names, opening: 0, closing: -52260,
      entries: [entry("a", food.id, "DR", 68760), entry("b", food.id, "CR", 16500), entry("c", bank.id, "CR", 10), entry("d", bank.id, "DR", 10)] as never,
    });
    expect(fy.accounts).toHaveLength(2);
    expect(sides.left).toEqual([{ name: "Closing balance", balance: 52260, bold: true }]);
    expect(sides.right).toEqual([{ name: "To Food", balance: 52260 }]);
  });
});

describe("books under their groups", () => {
  function withGroups() {
    const draft = makeDraft();
    const group = (name: string, type: "Account" | "Ledger") => draft.createGroup({ name, type, group: type === "Account" ? BALANCE_SHEET_GROUP_ID : CAPITAL_ACCOUNT_GROUP_ID } as never).id;
    const [banks, home, car] = [group("Banks", "Account"), group("Home", "Ledger"), group("Car", "Ledger")];
    const iob = draft.createAccount({ name: "IOB", group: banks });
    const cash = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID });
    const ledger = (name: string, own: string) => draft.createLedger({ name, group: own }).id;
    const [food, milk, petrol, fees] = [ledger("Food", home), ledger("Milk", home), ledger("Petrol", car), ledger("Fees", CAPITAL_ACCOUNT_GROUP_ID)];
    const post = (from: string, to: string, type: "CR" | "DR", amount: number) =>
      draft.createSimpleVoucher({ date: new Date(2024, 3, 5), amount, type, primaryBook: from, primaryBookType: "account-book", secondaryBook: to, secondaryBookType: "ledger-book" } as never);
    post(iob.id, fees, "CR", 5000);
    post(iob.id, food, "DR", 300.1);
    post(iob.id, petrol, "DR", 900);
    post(cash.id, food, "DR", 100.2);
    post(iob.id, milk, "CR", 40); // given back: on the other side
    const fy = assembleYear(draft.data);
    return { fy, names: new Map([...fy.accounts, ...fy.ledgers].map((b) => [b.id, b.name])), of: groupFinder([...fy.accounts, ...fy.ledgers], fy.groups) };
  }
  const short = (lines: { level?: string; name: string; balance: number }[]) => lines.map(({ level, name, balance }) => [level ?? "", name, balance]);

  it("gives every group with its total on each side, and the books in no group after them", () => {
    const { fy, names, of } = withGroups();
    const sides = bookSummarySides(fy.accounts.find((b) => b.name === "IOB") as never, names, of);
    expect(short(sides.left)).toEqual([["group", "Home", 40], ["item", "From Milk", 40], ["", "From Fees", 5000]]);
    expect(short(sides.right)).toEqual([["group", "Car", 900], ["item", "To Petrol", 900], ["group", "Home", 300.1], ["item", "To Food", 300.1], ["", "Closing balance", 3839.9]]);
    // A group's total is not added to its books again.
    expect([sides.leftTotal, sides.rightTotal]).toEqual([5040, 5040]);
  });

  it("adds up several books too, with the same totals as without groups", () => {
    const { fy, names, of } = withGroups();
    for (const part of combinedParts(fy.accounts as never, fy.ledgers as never)) {
      const [plain, grouped] = [combinedSummary(part.books, part.kind, names, true), combinedSummary(part.books, part.kind, names, true, of)];
      expect([grouped.leftTotal, grouped.rightTotal]).toEqual([plain.leftTotal, plain.rightTotal]);
    }
    const all = combinedSummary(fy.accounts as never, "account", names, false, of);
    expect(short(all.right).slice(2, 4)).toEqual([["group", "Home", 400.3], ["item", "To Food", 400.3]]);
  });
});

describe("account to account entries", () => {
  it("lists each once with where the money left and where it came", () => {
    const { fy, cash, bank, names } = sample();
    const fromVouchers = accountTransfers(fy.transactions);
    const fromBooks = transfersOf(fy.accounts as never);
    const short = (rows: typeof fromBooks | typeof fromVouchers) => rows.map(({ from, to, amount }) => ({ from, to, amount }));
    const expected = [
      { from: cash.id, to: bank.id, amount: 700.1 },
      { from: bank.id, to: cash.id, amount: 50 },
    ];
    expect(short(fromVouchers)).toEqual(expected);
    expect(short(fromBooks)).toEqual(expected);
    // The bank's own copies read the same way round.
    expect(short(transfersOf(fy.accounts.filter((b) => b.id === bank.id) as never))).toEqual(expected);
    expect(transferPairs(fromBooks, names).map((p) => [names.get(p.from), names.get(p.to), p.count, p.amount])).toEqual([
      ["Bank", "Cash", 1, 50],
      ["Cash", "Bank", 1, 700.1],
    ]);
    const each = transferAccounts(fromBooks, names);
    expect(each.map(({ name, dr, cr, net }) => [name, dr, cr, net])).toEqual([["Bank", 700.1, 50, 650.1], ["Cash", 50, 700.1, -650.1]]);
    expect(each.reduce((sum, row) => sum + row.net, 0)).toBe(0);
  });
});

describe("Excel, only summary", () => {
  it("has the combined, separate and account to account sheets", () => {
    const { fy } = sample();
    const book = fillWorkbook(new ExcelJS.Workbook(), fy as never, {
      title: "Summary", statements: false, summaries: false, entries: false, transfers: true,
      bookSummary: { separate: true, combined: true },
      bookIds: [...fy.accounts, ...fy.ledgers].map((b) => b.id),
    });
    expect(book.worksheets.map((s) => s.name)).toEqual(["Accounts combined", "Ledgers combined", "Book summaries", "Account to account"]);
  });

  it("puts the entries under their head, their amounts one column in", () => {
    const { fy } = sample();
    const book = fillWorkbook(new ExcelJS.Workbook(), fy as never, {
      title: "Summary", statements: false, summaries: false, entries: false,
      bookSummary: { separate: false, combined: true, nested: true },
      bookIds: fy.accounts.map((b) => b.id),
    });
    const sheet = book.getWorksheet("Accounts combined")!;
    const row = (at: number) => Array.from({ length: 5 }, (_, i) => sheet.getRow(at).getCell(i + 1).value ?? "");
    const day = (month: number) => new Date(Date.UTC(2024, month, 5));
    expect(row(4)).toEqual(["Date", "Entry", "Narration", "Amount", "Total"]);
    expect(row(5)).toEqual(["Dr side", "", "", "", ""]);
    expect(row(6)).toEqual(["Opening balance", "", "", "", 1000]);
    expect(row(7)).toEqual(["From Fees", "", "", "", 5000]);
    expect(row(8)).toEqual([day(3), "From Fees to Bank", "", 5000, ""]);
    expect(row(9)).toEqual(["Total", "", "", "", 6000]);
    expect(row(11)).toEqual(["Cr side", "", "", "", ""]);
    expect(row(12)).toEqual(["To Food", "", "", "", 500]);
    expect(row(13)).toEqual([day(3), "From Cash to Food", "", 200, ""]);
    expect(row(14)).toEqual([day(4), "From Bank to Food", "", 300, ""]);
    expect(row(15)).toEqual(["Closing balance", "", "", "", 5500]);
    expect(row(16)).toEqual(["Total", "", "", "", 6000]);
    expect([12, 13, 14, 15].map((at) => sheet.getRow(at).outlineLevel || 0)).toEqual([0, 1, 1, 0]);
  });
});

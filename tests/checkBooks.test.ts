import { describe, expect, it } from "vitest";
import { CHECKS, checkBooks, openingMismatches, runChecks } from "@/core/insights/checks";
import { nearlySame } from "@/core/insights/deepChecks";
import { MUST_FIX, noteId, splitFine } from "@/core/insights/checkNotes";
import { headerIndexData } from "@/core/year/io";
import { assembleYear } from "@/core/year/watch";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

const groups = [
  { id: "default-cash-in-hand", name: "Cash-in-Hand", group: BALANCE_SHEET_GROUP_ID },
  { id: "default-indirect-expenses", name: "Indirect Expenses", group: CAPITAL_ACCOUNT_GROUP_ID },
  { id: "default-direct-incomes", name: "Direct Incomes", group: CAPITAL_ACCOUNT_GROUP_ID },
];

function year() {
  const draft = makeDraft();
  groups.forEach((group) =>
    draft.createGroup({ name: group.name, type: group.group === BALANCE_SHEET_GROUP_ID ? "Account" : "Ledger", group: group.group } as never)
  );
  const groupId = (name: string) => Object.values(draft.data.groups).find((g) => g.name === name)!.id;
  const cash = draft.createAccount({ name: "Cash", group: groupId("Cash-in-Hand") });
  const rent = draft.createLedger({ name: "Rent", group: groupId("Indirect Expenses") });
  const fees = draft.createLedger({ name: "Fees", group: groupId("Direct Incomes") });
  const suspense = draft.createLedger({ name: "Suspense", group: CAPITAL_ACCOUNT_GROUP_ID });
  draft.createLedger({ name: "Unused", group: CAPITAL_ACCOUNT_GROUP_ID });
  const post = (day: number, type: "CR" | "DR", amount: number, other: { id: string }, particular?: string) =>
    draft.createSimpleVoucher({
      date: new Date(2024, 4, day),
      amount,
      type,
      particular,
      primaryBook: cash.id,
      primaryBookType: "account-book",
      secondaryBook: other.id,
      secondaryBookType: "ledger-book",
    });
  post(1, "DR", 15000, rent); // cash out before any money came in
  post(2, "CR", 250000, fees, "Fees"); // cash in, above 2 lakh
  post(3, "DR", 500, suspense, "?"); // suspense
  post(3, "DR", 500, suspense, "?"); // twice
  return assembleYear(draft.data);
}

describe("check books", () => {
  it("finds the usual mistakes", () => {
    const fy = year();
    const findings = checkBooks(fy.accounts as never, fy.ledgers as never, fy.groups, new Date(2024, 5, 1));
    const byId = Object.fromEntries(findings.map((f) => [f.id, f]));
    expect(Object.keys(byId).sort()).toEqual(
      ["cash-269st", "cash-40a3", "duplicates", "negative-cash", "no-narration", "suspense", "unused", "no-group", "cash-high"].sort()
    );
    expect(byId["negative-cash"].items[0].detail).toContain("01-05-24");
    expect(byId["cash-40a3"].items[0].amount).toBe(15000);
    expect(byId["cash-269st"].items[0].amount).toBe(250000);
    expect(byId.suspense.items[0].label).toBe("Suspense");
    expect(byId.duplicates.items[0].detail).toBe("2 times");
    expect(byId.duplicates.items[0].entries).toHaveLength(2);
    expect(byId.unused.items.map((i) => i.label)).toEqual(["Unused"]);
    expect(byId["no-narration"].items).toHaveLength(1);
  });

  it("compares openings with last year's closing", () => {
    const fy = year();
    const cash = fy.accounts[0];
    expect(openingMismatches(fy.accounts as never, new Map([[cash.id, 0]]))).toEqual([]);
    const off = openingMismatches(fy.accounts as never, new Map([[cash.id, 5000]]));
    expect(off[0].detail).toBe("Opening ₹0 Dr, last year closed at ₹5,000 Dr");
  });
});


describe("more checks", () => {
  type Post = { on: [number, number]; amount: number; type?: "CR" | "DR"; to: string; text?: string; ref?: string; from?: string };
  const run = (posts: Post[], change?: (fy: ReturnType<typeof assembleYear>) => void) => {
    const draft = makeDraft();
    const group = (name: string, type: "Account" | "Ledger") =>
      draft.createGroup({ name, type, group: type === "Account" ? BALANCE_SHEET_GROUP_ID : CAPITAL_ACCOUNT_GROUP_ID } as never).id;
    const inHand = group("Cash-in-Hand", "Account");
    const banks = group("Bank Accounts", "Account");
    const loans = group("Unsecured Loans", "Account");
    const costs = group("Indirect Expenses", "Ledger");
    const books: Record<string, { id: string; recordType: string }> = {
      cash: draft.createAccount({ name: "Cash", group: inHand }),
      bank: draft.createAccount({ name: "Bank", group: banks }),
      loan: draft.createAccount({ name: "Manoj", group: loans }),
      rent: draft.createLedger({ name: "Rent", group: costs }),
      food: draft.createLedger({ name: "Food", group: costs }),
      petrol: draft.createLedger({ name: "Petrol / CNG", group: costs }),
      car: draft.createAccount({ name: "Car", group: group("Fixed Assets", "Account") }),
    };
    draft.createSpecialVoucher({ primaryBook: books.cash.id, primaryBookType: "account-book", transacionCategory: "open", type: "CR", amount: 900000, date: new Date(2024, 3, 1), particular: "Opening" } as never);
    draft.createSpecialVoucher({ primaryBook: books.bank.id, primaryBookType: "account-book", transacionCategory: "open", type: "CR", amount: 900000, date: new Date(2024, 3, 1), particular: "Opening" } as never);
    posts.forEach(({ on, amount, type = "DR", to, text = "x", ref, from = "cash" }) =>
      draft.createSimpleVoucher({ date: new Date(on[0] < 4 ? 2025 : 2024, on[0] - 1, on[1]), amount, type, particular: text, reference: ref, primaryBook: books[from].id, primaryBookType: "account-book", secondaryBook: books[to].id, secondaryBookType: books[to].recordType } as never)
    );
    const fy = assembleYear(draft.data);
    change?.(fy);
    const found = checkBooks(fy.accounts as never, fy.ledgers as never, fy.groups, new Date(2025, 2, 31), { start: new Date(2024, 3, 1), end: new Date(2025, 2, 31) });
    found.forEach((finding) => expect(CHECKS.map((check) => check.id)).toContain(finding.id));
    return (id: string) => found.find((finding) => finding.id === id)?.items ?? [];
  };

  it("is quiet on sound books", () => {
    const found = run([{ on: [4, 5], amount: 500, to: "food" }, { on: [5, 5], amount: 800, to: "rent", from: "bank" }, { on: [6, 1], amount: 5000, to: "bank", text: "Interest" }]);
    // The sample opens with much cash and has only three entries in the year.
    CHECKS.filter((check) => !["unused", "cash-high", "bank-stale"].includes(check.id)).forEach((check) => expect([check.id, found(check.id)]).toEqual([check.id, []]));
  });

  it("finds an entry whose two books differ, and a balance that is off", () => {
    const found = run([{ on: [4, 5], amount: 500, to: "food" }, { on: [4, 6], amount: 70, to: "rent" }], (fy) => {
      const food = fy.ledgers.find((book) => book.name === "Food")!;
      food.transactions = [{ ...food.transactions[0], amount: 50 }];
      const rent = fy.ledgers.find((book) => book.name === "Rent")!;
      rent.transactions = [];
    });
    expect(found("one-sided").map((item) => item.detail)).toEqual(["₹500 in one book, ₹50 in the other", "Not in Rent"]);
    expect(found("balance").map((item) => item.label).sort()).toEqual(["Food", "Rent"]);
  });

  it("knows the cash limits for loans and split payments", () => {
    const found = run([
      { on: [4, 5], amount: 20000, type: "CR", to: "loan" },
      { on: [4, 9], amount: 19999, type: "DR", to: "loan" },
      { on: [5, 5], amount: 6000, to: "food" },
      { on: [5, 5], amount: 5000, to: "food" },
      { on: [6, 5], amount: 90000, type: "CR", to: "loan", from: "bank" },
    ]);
    expect(found("cash-loan").map((item) => [item.amount, item.detail])).toEqual([[20000, "Loan taken in cash (s.269SS)"]]);
    expect(found("cash-split").map((item) => item.amount)).toEqual([11000]);
    expect(found("cash-40a3")).toEqual([]);
  });

  it("finds repeats, a zero too many, a missed month and wrong years", () => {
    const rent = [4, 5, 6, 8, 9, 10, 11].map((month) => ({ on: [month, 3] as [number, number], amount: month === 11 ? 80000 : 8000, to: "rent", from: "bank" }));
    const found = run([
      ...rent,
      { on: [7, 1], amount: 2500, to: "food", ref: "UPI 40012345" },
      { on: [7, 9], amount: 900, to: "food", ref: "40012345 (UPI)" },
      { on: [7, 9], amount: 901, to: "food", ref: "UPI" },
      { on: [7, 2], amount: 2500, to: "food" },
      { on: [12, 2], amount: 3000, to: "food" },
      { on: [12, 2], amount: 3000, to: "rent" },
    ]);
    expect(found("same-reference")).toHaveLength(2);
    expect(found("maybe-twice").map((item) => item.detail)).toEqual(["Same amount on 01-07-24", "Same day and amount as Cash ↔ Food"]);
    expect(found("unusual-amount").map((item) => item.amount)).toEqual([80000]);
    expect(found("missed-month").map((item) => item.detail)).toEqual(["Nothing in Jul 2024"]);
    const wrong = run([{ on: [4, 5], amount: 500, to: "food" }], (fy) => {
      [...fy.accounts, ...fy.ledgers].forEach((book) => (book.transactions = book.transactions.map((row) => (row.transacionCategory === "simple" ? { ...row, date: new Date(2023, 3, 5) } : row))));
    });
    expect(wrong("outside-year")).toHaveLength(1);
  });

  it("finds swapped, reversed and misplaced entries", () => {
    const found = run([
      ...[1, 2, 3, 4, 5].map((day) => ({ on: [4, day * 4] as [number, number], amount: 100 + day, to: "food" })),
      { on: [4, 25], amount: 300, type: "CR", to: "food" },
      { on: [5, 1], amount: 7000, to: "bank" },
      { on: [5, 3], amount: 7000, type: "CR", to: "bank" },
      { on: [6, 1], amount: 450, to: "food", text: "paid for petrol / cng, scooter" },
      { on: [6, 2], amount: 450, to: "food", text: "petrolium jelly" },
    ]);
    expect(found("entry-side").map((item) => [item.amount, item.detail])).toEqual([[300, "Cr in Food, the rest are Dr"]]);
    expect(found("reversed").map((item) => item.detail)).toEqual(["The other way on 01-05-24"]);
    expect(found("reversed")[0].entries).toHaveLength(2);
    expect(found("other-ledger").map((item) => item.amount)).toEqual([450]);
  });

  it("finds what was not entered or kept", () => {
    const daily = Array.from({ length: 30 }, (_, i) => ({ on: [i < 15 ? 4 : 6, (i % 15) + 1] as [number, number], amount: 10 + i, to: "food" }));
    const found = run([...daily, { on: [4, 2], amount: 500000, to: "car", from: "bank" }, { on: [4, 3], amount: 9000, to: "car", from: "bank" }]);
    expect(found("quiet-days").map((item) => item.label)).toEqual(["16-04-24 to 31-05-24", "16-06-24 to 30-03-25"]);
    expect(found("bank-stale").map((item) => item.label)).toEqual(["Bank"]);
    expect(found("depreciation").map((item) => [item.label, item.amount])).toEqual([["Car", 509000]]);
    expect(found("asset-bill").map((item) => item.amount)).toEqual([500000]);
  });

  it("finds much cash and a second opening", () => {
    const found = run([{ on: [4, 2], amount: 600000, to: "bank" }, { on: [5, 2], amount: 300000, to: "bank" }, { on: [5, 9], amount: 200000, type: "CR", to: "bank" }, { on: [6, 2], amount: 150000, to: "bank" }], (fy) => {
      const bank = fy.accounts.find((book) => book.name === "Bank")!;
      bank.transactions = [bank.transactions[0], ...bank.transactions];
    });
    expect(found("cash-deposit").map((item) => [item.label, item.amount])).toEqual([["Bank", 1050000]]);
    expect(found("cash-high").map((item) => item.amount)).toEqual([900000]);
    expect(found("opening-twice").map((item) => item.label)).toEqual(["Bank"]);
  });
});

describe("marking fine and commenting", () => {
  const sample = () => {
    const fy = year();
    return checkBooks(fy.accounts as never, fy.ledgers as never, fy.groups, new Date(2024, 5, 1));
  };
  const mark = (check: string, item: { key?: string; sign?: string }, fine = true, comment?: string) => ({
    id: noteId(check, item as never), sign: item.sign ?? "", fine, comment, at: 1,
  });

  it("moves a marked line out, and back when the entry changes", () => {
    const findings = sample();
    const rent = findings.find((finding) => finding.id === "cash-40a3")!;
    const note = mark("cash-40a3", rent.items[0]);
    const { open, fine } = splitFine(findings, [note]);
    expect(open.some((finding) => finding.id === "cash-40a3")).toBe(false);
    expect(fine.map((finding) => finding.id)).toEqual(["cash-40a3"]);
    const changed = [{ ...rent, items: [{ ...rent.items[0], sign: "other" }] }];
    expect(splitFine(changed, [note]).open).toHaveLength(1);
    // A comment alone hides nothing.
    expect(splitFine(findings, [mark("cash-40a3", rent.items[0], false, "ask CA")]).fine).toEqual([]);
  });

  it("gives every line its own key", () => {
    sample().forEach((finding) => {
      const keys = finding.items.map((item) => item.key);
      expect(keys.every(Boolean)).toBe(true);
      expect(new Set(keys).size).toBe(keys.length);
    });
  });

  it("never waves off books that do not add up", () => {
    const item = { label: "x", key: "x", sign: "" };
    const broken = Array.from(MUST_FIX).map((id) => ({ id, level: "warn" as const, title: "", why: "", items: [item] }));
    expect(splitFine(broken, broken.map((finding) => mark(finding.id, item))).open).toHaveLength(MUST_FIX.size);
  });

  it("is saved with the year, even a locked one, and taken out again", () => {
    const draft = makeDraft();
    expect(headerIndexData(draft.data.header)).not.toHaveProperty("checkNotes");
    draft.data.header.locked = true;
    draft.setCheckNotes([mark("future", { key: "a" }, true, "  post-dated  "), mark("future", { key: "b" })]);
    expect(draft.isDirty()).toBe(true);
    expect(assembleYear(draft.data).checkNotes?.map((note) => note.comment)).toEqual(["post-dated", undefined]);
    draft.setCheckNotes([mark("future", { key: "a" }, false), mark("future", { key: "b" }, false)]);
    expect(headerIndexData(draft.data.header).checkNotes).toEqual([]);
  });
});

describe("forgotten and misplaced", () => {
  const kinds = [["Bank Accounts", "a"], ["Secured Loans", "a"], ["Sundry Creditors", "a"], ["Indirect Expenses", "l"]] as const;
  const groupList = kinds.map(([name]) => ({ id: name, name }));
  type Line = { id: string; date: Date; type: "CR" | "DR"; amount: number; [key: string]: unknown };
  const book = (id: string, group: string, transactions: Line[], recordType = "account-book") => ({
    id, name: id, group, recordType, transactions,
    balance: transactions.reduce((sum, row) => sum + (row.type === "CR" ? row.amount : -row.amount), 0),
  });
  const on = (month: number, date: number) => new Date(2024, month - 1, date);
  const open = (id: string, type: "CR" | "DR", amount: number, date = on(4, 1)): Line => ({ id, date, type, amount, transacionCategory: "open", primaryBook: id });
  const run = (extra: Partial<Line>[], loanInterest = false) => {
    const lines = extra.map((row, index) => ({ id: "e" + index, date: on(5, index + 1), type: "DR", amount: 100, primaryBook: "SBI", secondaryBook: "Office", ...row })) as Line[];
    const of = (id: string) => lines.filter((row) => row.primaryBook === id || row.secondaryBook === id);
    const accounts = [
      book("SBI", "Bank Accounts", [open("o1", "CR", 900000), ...of("SBI")]),
      book("Car loan", "Secured Loans", [open("o2", "DR", 300000)]),
      book("Sharma", "Sundry Creditors", [open("o3", "DR", 4, on(6, 1))]),
    ];
    const ledgers = [book("Office", "Indirect Expenses", of("Office"), "ledger-book"), book("Travel", "Indirect Expenses", of("Travel"), "ledger-book")];
    if (loanInterest) ledgers.push(book("Interest paid", "Indirect Expenses", [{ id: "i", date: on(5, 1), type: "DR", amount: 1, primaryBook: "SBI", secondaryBook: "Interest paid" }], "ledger-book"));
    const all = checkBooks(accounts as never, ledgers as never, groupList, new Date(2025, 2, 31), { start: on(4, 1), end: new Date(2025, 2, 31) });
    return (id: string) => all.find((finding) => finding.id === id)?.items ?? [];
  };

  it("finds forgotten interest, still and tiny balances, and a late opening", () => {
    const found = run([{}]);
    expect(found("bank-interest").map((item) => item.label)).toEqual(["SBI"]);
    expect(found("loan-interest").map((item) => item.label)).toEqual(["Car loan"]);
    expect(found("still-balance").map((item) => item.label)).toEqual(["Car loan"]);
    expect(found("tiny-balance").map((item) => item.label)).toEqual(["Sharma"]);
    expect(found("opening-date").map((item) => item.label)).toEqual(["Sharma"]);
    expect(run([{ type: "CR", particular: "Interest Q1" }], true)("bank-interest")).toEqual([]);
    expect(run([{}], true)("loan-interest")).toEqual([]);
  });

  it("finds an asset in expenses, an empty amount and an odd ledger", () => {
    const petrol = { particular: "Petrol 12", secondaryBook: "Travel" };
    const found = run([
      { amount: 45000, particular: "Dell laptop" },
      { amount: 45000, particular: "Laptop repair" },
      { amount: 0 },
      petrol, petrol, petrol,
      { particular: "petrol" },
    ]);
    expect(found("asset-expense").map((item) => item.detail)).toEqual(["Dell laptop"]);
    expect(found("zero-amount")).toHaveLength(1);
    expect(found("usual-ledger").map((item) => item.detail)).toEqual(['"petrol" is in Office, 3 times in Travel']);
  });

  it("asks for bills and references only where they are kept", () => {
    const big = { amount: 60000, particular: "Paint" };
    expect(run([big])("expense-bill")).toEqual([]);
    expect(run([big])("no-reference")).toEqual([]);
    expect(run([big, { bills: [{}] }])("expense-bill")).toHaveLength(1);
    expect(run([big, ...Array.from({ length: 10 }, (_, i) => ({ reference: "UTR99" + i * 7 }))])("no-reference")).toHaveLength(1);
  });
});

describe("rules on every book, group and month", () => {
  type L = { id: string; date: Date; type: "CR" | "DR"; amount: number; [key: string]: unknown };
  const tree = [
    { id: "balance-sheet", name: "Balance Sheet", type: "Account" },
    { id: "capital-account", name: "Capital Account", type: "Ledger" },
    { id: "bank", name: "Bank Accounts", type: "Account", group: "balance-sheet" },
    { id: "cash", name: "Cash in Hand", type: "Account", group: "balance-sheet" },
    { id: "exp", name: "Expenses", type: "Ledger", group: "capital-account" },
    { id: "office", name: "Office", type: "Ledger", group: "exp" },
    { id: "deep", name: "Rooms", type: "Ledger", group: "office" },
    { id: "lost", name: "Astray", type: "Ledger", group: "gone" },
  ];
  const run = (lines: Partial<L>[], extra: { name: string; group: string; type?: string }[] = [], groups = tree) => {
    const rows = lines.map((row, index) => ({ id: "e" + index, date: new Date(2024, 4, 5), type: "DR", amount: 1000, particular: "x", primaryBook: "SBI", secondaryBook: "Rent", ...row })) as L[];
    const book = (name: string, group: string, recordType: string) => {
      let sum = 0;
      const own = rows.filter((row) => row.primaryBook === name || row.secondaryBook === name).map((row) => ({ ...row, nextBalance: (sum += row.type === "CR" ? row.amount : -row.amount) }));
      return { id: name, name, group, recordType, transactions: own, balance: sum };
    };
    const accounts = [book("SBI", "bank", "account-book"), book("Cash", "cash", "account-book")];
    const ledgers = [book("Rent", "deep", "ledger-book"), ...extra.map((item) => book(item.name, item.group, item.type ?? "ledger-book"))];
    const result = runChecks(accounts as never, ledgers as never, groups, new Date(2025, 2, 31), { start: new Date(2024, 3, 1), end: new Date(2025, 2, 31) });
    return { ...result, found: (id: string) => result.findings.find((item) => item.id === id)?.items ?? [] };
  };
  const monthly = (count: number, change: (index: number) => Partial<L> = () => ({})) => Array.from({ length: count }, (_, index) => ({ date: new Date(2024, 3 + index, 5), ...change(index) }));

  it("knows a name one letter apart", () => {
    expect(nearlySame("sharma traders", "sharma trader")).toBe(true);
    expect(nearlySame("sharma", "shamra")).toBe(true);
    expect(nearlySame("sharma", "verma")).toBe(false);
    const names = ["Sharma Traders", "Sharma Trader", "TDS 25-26", "TDS 26-27"].map((name) => ({ name, group: "exp" }));
    expect(run([{}], names).found("near-name")).toHaveLength(1);
  });

  it("reads the words of a narration", () => {
    const { found } = run([
      { particular: "Rent by UPI", primaryBook: "Cash" },
      { particular: "ATM withdrawal" },
      { particular: "Refund of rent" },
      { particular: "Received from Ram" },
      { particular: "Paid to Ram", type: "CR" },
      { particular: "Son birthday cake" },
      { particular: "Advance tax Q2" },
      { particular: "SIP HDFC" },
      { particular: "Loan given to Ram" },
      { particular: "Rent for November" },
      { particular: "Paid 10,000" },
      { particular: "Tea", amount: 10.5, primaryBook: "Cash" },
    ]);
    ["digital-cash", "cash-in-bank", "refund-side", "got-paid-out", "gave-paid-in", "personal", "own-tax", "saving-expense", "loan-expense", "month-name", "amount-said", "cash-paise"].forEach((id) =>
      expect([id, found(id).length]).toEqual([id, 1])
    );
  });

  it("watches monthly payments", () => {
    expect(run(monthly(6, (index) => (index === 3 ? { amount: 100 } : {}))).found("amount-changed")).toHaveLength(1);
    expect(run([...monthly(5), { date: new Date(2024, 5, 25) }]).found("month-twice")[0].entries).toHaveLength(2);
    expect(run(monthly(7, (index) => (index === 3 ? { amount: 90000 } : {}))).found("month-high")).toHaveLength(1);
    expect(run(monthly(7).filter((_, index) => index !== 3)).found("bank-month").map((item) => item.detail)).toEqual(["Nothing in Jul 2024"]);
    expect(run(monthly(12)).findings.map((item) => item.id)).toEqual(["negative-cash", "bank-interest", "unused", "group-parent", "group-empty"]);
  });

  it("looks at each book in each month", () => {
    const back = run([...monthly(5), { date: new Date(2024, 9, 5), type: "CR", amount: 700 }]);
    expect(back.found("month-side").map((item) => item.detail)).toEqual(["₹700 Cr in Oct 2024"]);
    const burst = run([...monthly(5), ...Array.from({ length: 12 }, (_, index) => ({ date: new Date(2024, 5, 6 + index), amount: 10 + index }))]);
    expect(burst.found("month-burst").map((item) => item.detail)).toEqual(["13 in Jun 2024, usually about 1"]);
    // Two months more, and only what applies to them is added.
    expect(run(monthly(8)).made - run(monthly(6)).made).toBeGreaterThan(8);
  });

  it("goes through groups under groups", () => {
    const { found } = run([{ type: "CR", amount: 9000 }], [{ name: "Paper", group: "office" }, { name: "Van", group: "exp", type: "account-book" }]);
    // Rent is in Rooms, under Office, under Expenses: it counts for both above.
    expect(found("group-side").map((item) => item.label)).toEqual(["Expenses", "Office"]);
    expect(found("group-parent").map((item) => item.label)).toEqual(["Astray"]);
    expect(found("group-empty").map((item) => item.label)).toEqual(["Astray"]);
    expect(found("group-type").map((item) => item.label)).toEqual(["Van"]);
    // A circle of groups does not hang it.
    const circle = [...tree, { id: "a", name: "A", type: "Ledger", group: "b" }, { id: "b", name: "B", type: "Ledger", group: "a" }];
    expect(run([{}], [], circle).found("group-parent")).toHaveLength(3);
  });

  it("makes over a thousand checks on a usual set of books, fast", () => {
    const names = Array.from({ length: 80 }, (_, index) => ({ name: `Ledger ${String.fromCharCode(65 + (index % 26))}${index}`, group: index % 2 ? "exp" : "office" }));
    const lines = Array.from({ length: 6000 }, (_, index) => ({ date: new Date(2024, 3 + (index % 12), 1 + (index % 28)), amount: 100 + index, secondaryBook: names[index % 80].name, particular: "Entry number " + index }));
    const start = performance.now();
    const result = run(lines, names);
    expect(performance.now() - start).toBeLessThan(3000);
    expect(result.made).toBeGreaterThan(1000);
    expect(result.months).toBe(12);
  });
});

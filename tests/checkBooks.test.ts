import { describe, expect, it } from "vitest";
import { CHECKS, cashSections, checkBooks, openingMismatches, runChecks } from "@/core/insights/checks";
import { Facts, digitsMixed, nearlySame, sameWords } from "@/core/insights/checkRule";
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
      bank: draft.createAccount({ name: "Bank", group: banks, accountNumber: "30012345678", ifscCode: "SBIN0001234" }),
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

type L = { id: string; date: Date; type: "CR" | "DR"; amount: number; [key: string]: unknown };
type Extra = { name: string; group: string; type?: string; [key: string]: unknown };
const tree: { id: string; name: string; type: string; group?: string; balance?: number }[] = [
  { id: "balance-sheet", name: "Balance Sheet", type: "Account" },
  { id: "capital-account", name: "Capital Account", type: "Ledger" },
  { id: "bank", name: "Bank Accounts", type: "Account", group: "balance-sheet" },
  { id: "cash", name: "Cash in Hand", type: "Account", group: "balance-sheet" },
  { id: "exp", name: "Expenses", type: "Ledger", group: "capital-account" },
  { id: "office", name: "Office", type: "Ledger", group: "exp" },
  { id: "deep", name: "Rooms", type: "Ledger", group: "office" },
  { id: "lost", name: "Astray", type: "Ledger", group: "gone" },
];
const wide = [
  ...tree.filter((group) => group.id !== "lost"),
  ...["Fixed Assets", "Investments", "Sundry Debtors", "Sundry Creditors", "Unsecured Loans", "Secured Loans", "Duties & Taxes"].map((name) => ({ id: name, name, type: "Account", group: "balance-sheet" })),
  ...["Incomes", "Drawings"].map((name) => ({ id: name, name, type: "Ledger", group: "capital-account" })),
];
/** Entries are SBI to Rent, ₹1,000 Dr on 5 May 2024, but for what is given. */
const run = (lines: Partial<L>[], extra: Extra[] = [], groups = tree, facts?: Omit<Facts, "running">, all?: L[]) => {
  const rows = lines.map((row, index) => ({ id: "e" + index, date: new Date(2024, 4, 5), type: "DR", amount: 1000, particular: "x", primaryBook: "SBI", secondaryBook: "Rent", ...row })) as L[];
  const isAccount = (name: unknown) => ["SBI", "Cash"].includes(name as string) || extra.some((item) => item.name === name && item.type === "account-book");
  const book = ({ name, group, type, ...more }: Extra) => {
    let sum = 0;
    const transactions = rows
      .filter((row) => row.primaryBook === name || row.secondaryBook === name)
      // Between two accounts the other one has it the other way.
      .map((row) => (row.secondaryBook === name && isAccount(row.primaryBook) && isAccount(name) ? { ...row, primaryBook: name, secondaryBook: row.primaryBook, type: row.type === "CR" ? ("DR" as const) : ("CR" as const) } : row))
      .map((row) => ({ ...row, nextBalance: (sum += row.type === "CR" ? row.amount : -row.amount) }));
    return { id: name, name, group, recordType: type ?? "ledger-book", transactions, balance: sum, ...more };
  };
  const books = [{ name: "SBI", group: "bank", type: "account-book", accountNumber: "30012345678", ifscCode: "SBIN0001234" }, { name: "Cash", group: "cash", type: "account-book" }, { name: "Rent", group: "deep" }, ...extra].map(book);
  const result = runChecks(
    books.filter((item) => item.recordType === "account-book") as never,
    books.filter((item) => item.recordType !== "account-book") as never,
    groups,
    new Date(2025, 2, 31),
    { start: new Date(2024, 3, 1), end: new Date(2025, 2, 31) },
    all as never,
    facts
  );
  return { ...result, found: (id: string) => result.findings.find((item) => item.id === id)?.items ?? [] };
};
const monthly = (count: number, change: (index: number) => Partial<L> = () => ({})) => Array.from({ length: count }, (_, index) => ({ date: new Date(2024, 3 + index, 5), ...change(index) }));

describe("rules on every book, group and month", () => {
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

describe("the year, and what is known of it", () => {
  const open = (change: Partial<L>): Partial<L> => ({ transacionCategory: "open", secondaryBook: undefined, date: new Date(2024, 3, 1), ...change });

  it("compares the openings with the opening capital", () => {
    const lines = [open({ type: "CR", amount: 5000 }), open({ primaryBook: "Rent", type: "DR", amount: 1000 }), {}];
    expect(run(lines, [], tree, { capital: 0 }).found("balance-sheet")).toMatchObject([{ label: "Off by ₹6,000", detail: "Opening capital is ₹0 Cr, the openings of your books come to ₹6,000 Cr" }]);
    expect(run(lines, [], tree, { capital: 6000 }).found("balance-sheet")).toEqual([]);
    expect(run(lines).found("balance-sheet")).toEqual([]);
  });

  it("agrees with a real year, also one brought forward with its ledgers", () => {
    const draft = makeDraft();
    const [cash, rent, fees] = [draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID }), ...["Rent", "Fees"].map((name) => draft.createLedger({ name, group: CAPITAL_ACCOUNT_GROUP_ID }))];
    const opening = (book: { id: string; recordType: string }, type: "CR" | "DR", amount: number) =>
      draft.createSpecialVoucher({ primaryBook: book.id, primaryBookType: book.recordType, transacionCategory: "open", type, amount, date: new Date(2024, 3, 1), particular: "Opening" } as never);
    opening(cash, "CR", 9000.35);
    opening(rent, "DR", 4000);
    opening(fees, "CR", 12000);
    const items = () => {
      const fy = assembleYear(draft.data);
      const { findings } = runChecks(fy.accounts as never, fy.ledgers as never, fy.groups, new Date(2024, 5, 1), undefined, fy.transactions as never, { capital: fy.capitalBackForward, ids: fy.transactionIds });
      return findings.filter((item) => ["balance-sheet", "group-total", "no-record"].includes(item.id)).flatMap((item) => item.items.map((found) => found.label));
    };
    // 9,000.35 in cash, 4,000 spent and 12,000 earned: 1,000.35 was there before.
    expect(items()).toEqual(["Off by ₹1,000.35"]);
    draft.upsertCapitalOpen(1000.35, new Date(2024, 3, 1));
    expect(items()).toEqual([]);
  });

  it("knows a wrong PAN", () => {
    expect(["ABCPE1234F", "abche1234f", "ABCDE1234F", "ABCP12345F"].map((pan) => run([{}], [], tree, { pan }).found("pan").length)).toEqual([0, 0, 1, 1]);
  });

  it("finds what was read twice or the wrong way round", () => {
    const on = (month: number, day: number, more: Partial<L> = {}) => ({ date: new Date(2024, month - 1, day), ...more });
    expect(run([on(6, 5), on(5, 6)]).found("date-swapped")[0].entries).toHaveLength(2);
    // Rent on the 6th, then on the 5th, and so on.
    expect(run([on(4, 5), on(6, 5), on(5, 6)]).found("date-swapped")).toEqual([]);
    const day = (date: number, month = 5) => [100, 200, 300].map((amount) => on(month, date, { amount }));
    expect(run([...day(5), ...day(9)]).found("day-twice").map((item) => [item.label, item.detail, item.amount])).toEqual([["09-05-24", "The same 3 entries as on 05-05-24", 600]]);
    expect(run([...day(5), ...day(5, 6)]).found("day-twice")).toEqual([]);
    // Every day the same: milk, tea and bus.
    expect(run([...day(5), ...day(6), ...day(7)]).found("day-twice")).toEqual([]);
    const bill = (name: string) => ({ bills: [{ name, size: 5120 }] });
    expect(run([bill("a.jpg"), { ...bill("a.jpg"), amount: 7 }, bill("b.jpg")]).found("bill-twice").map((item) => item.detail)).toEqual(["a.jpg"]);
    const said = (particular: string, date = 5, amount = 100) => on(5, date, { particular, amount });
    const { found } = run([
      said("UPI/DR/512345678901/RAM", 5), said("UPI 512345678901 RAM", 8, 90),
      said("NEFT SBIN525123456789 A", 5), said("NEFT-SBIN525123456789", 5, 60),
      said("to 919876543210", 5), said("to 919876543210", 6),
      said("Consumer 612345678901", 1), said("Consumer 612345678901", 28),
      said("a/c no. 712345678901", 1), said("a/c no. 712345678901", 3),
    ]);
    expect(found("number-twice").map((item) => item.detail)).toEqual(["No. 512345678901", "No. SBIN525123456789"]);
  });

  it("asks for monthly entries that were not added", () => {
    const item = { id: "r1", primaryBook: "SBI", secondaryBook: "Rent", type: "DR" as const, amount: 1000, day: 5 };
    const paper = [{ name: "Paper", group: "office" }];
    const others = monthly(5, () => ({ secondaryBook: "Paper" }));
    const missed = (lines: Partial<L>[], ids: string[], recurring = [item]) => run([...others, ...lines], paper, tree, { recurring, ids });
    const posted = ["rec-r1-2024-04", "rec-r1-2024-06"];
    expect(missed([], posted).found("recurring-missed").map((found) => found.detail)).toEqual(["Not added for May 2024, Jul 2024, Aug 2024"]);
    // Entered by hand counts as well.
    expect(missed([{ date: new Date(2024, 4, 20), amount: 1100 }], posted).found("recurring-missed").map((found) => found.detail)).toEqual(["Not added for Jul 2024, Aug 2024"]);
    // Never added: only the last month is asked for.
    expect(missed([], []).found("recurring-missed").map((found) => found.detail)).toEqual(["Not added for Aug 2024"]);
    // Every 3 months: only its own months are asked for, and a payment made a little early or late is one.
    const quarter = { ...item, every: 3 as const, month: 5 };
    expect(missed([], ["rec-r1-2024-05"], [quarter]).found("recurring-missed").map((found) => found.detail)).toEqual(["Not added for Aug 2024"]);
    expect(missed([{ date: new Date(2024, 6, 29) }], ["rec-r1-2024-05"], [quarter]).found("recurring-missed")).toEqual([]);
    expect(missed([], [], [{ ...item, secondaryBook: "Gone" }]).found("recurring-book")).toHaveLength(1);
    expect(missed([], posted).found("recurring-book")).toEqual([]);
  });

  it("counts entries that are in the list but nowhere else", () => {
    const capital = { id: "c", primaryBook: "capital", transacionCategory: "open" } as unknown as L;
    expect(run([{}], [], tree, { ids: ["e0", "a", "b"] }).found("no-record").map((item) => item.label)).toEqual(["2 entries"]);
    expect(run([{}], [], tree, { ids: ["e0", "c", "a"], capital: 5 }, [capital]).found("no-record").map((item) => item.label)).toEqual(["1 entry"]);
    // Offline the opening capital is not read either, so nothing can be said.
    expect(run([{}], [], tree, { ids: ["e0", "c"], capital: 5 }).found("no-record")).toEqual([]);
  });
});

describe("more of every book", () => {
  it("knows the names, groups and details of books", () => {
    expect(sameWords("Travel A/c")).toBe(sameWords("travel exp."));
    const { found } = run([{}, { primaryBook: "HDFC" }, ...["AEC Fees", "Fees - AEC", "Fees to AEC", "Sundaram Mutual Fund", "Petrol"].map((secondaryBook) => ({ secondaryBook }))], [
      ...["AEC Fees", "Fees - AEC", "Fees to AEC", "Sundaram Mutual Fund", "Mutual Fund charges"].map((name) => ({ name, group: "exp" })),
      { name: "Petrol", group: "balance-sheet", type: "account-book" },
      { name: "HDFC", group: "bank", type: "account-book", ifscCode: "SBIN0001234" },
      { name: "Lost one", group: "deleted" },
    ], wide);
    expect(found("name-alike").map((item) => [item.label, item.detail])).toEqual([["AEC Fees", "and Fees - AEC"]]);
    expect(found("group-gone").map((item) => item.label)).toEqual(["Lost one"]);
    expect(found("bank-details").map((item) => [item.label, item.detail])).toEqual([["HDFC", "No account number"]]);
    expect(found("ifsc-bank").map((item) => item.detail)).toEqual(["SBIN0001234 is State Bank of India"]);
    expect(found("ledger-owned").map((item) => item.label)).toEqual(["Sundaram Mutual Fund"]);
    expect(found("account-spent").map((item) => item.label)).toEqual(["Petrol"]);
  });

  it("reads amounts and numbers", () => {
    expect([[5800, 8500], [850, 8500], [8050, 8500], [100, 1000], [85, 8500]].map(([a, b]) => digitsMixed(a, b))).toEqual([true, true, true, false, false]);
    const { found } = run([
      { amount: 10.005 },
      { particular: "Bill of 2,150", amount: 2510 },
      { particular: "Bill of 2,510", amount: 2510 },
      { reference: "UPI 512345678901" },
      { reference: "UPI 51234567890" },
      { reference: "chq 1234567" },
      { reference: "0123456", amount: 123456, particular: "Tiles" },
      { particular: "Bill of 05-05-2023" },
      { particular: "Bill of 01/05/24" },
      { particular: "Policy till 31.03.2030" },
      { particular: "misc", amount: 20000 },
      { particular: "...", amount: 20000 },
      { particular: "किराया", amount: 20000 },
      { particular: "Testing 1" },
    ], [{ name: "demo", group: "exp" }]);
    expect(found("decimals")).toHaveLength(1);
    expect(found("amount-digits").map((item) => item.detail)).toEqual(["Bill of 2,150"]);
    expect(found("reference-length").map((item) => item.detail)).toEqual(["Ref UPI 51234567890 has 11 digits", "Ref chq 1234567 has 7 digits"]);
    expect(found("amount-reference")).toHaveLength(1);
    expect(found("date-said").map((item) => item.detail)).toEqual(["Bill of 05-05-2023"]);
    expect(found("narration-poor").map((item) => item.detail)).toEqual(["misc", "..."]);
    expect(found("trial").map((item) => item.label)).toEqual(["05-05-24 · SBI ↔ Rent", "demo"]);
    const milk = run([...Array.from({ length: 6 }, () => ({ amount: 1250 })), { amount: 1520 }, { amount: 700 }]);
    expect(milk.found("usual-digits").map((item) => item.amount)).toEqual([1520]);
  });

  it("finds cheque numbers left out", () => {
    const cheques = (numbers: string[]) => run(numbers.map((reference) => ({ reference }))).found("cheque-gap").map((item) => item.detail);
    expect(cheques(["000101", "Chq 000102", "000104", "000105"])).toEqual(["No. 000103"]);
    expect(cheques(["000101", "000102", "000103", "000205"])).toEqual([]);
    expect(cheques(["000101", "000103"])).toEqual([]);
  });

  it("knows what comes every month", () => {
    const others = Array.from({ length: 12 }, (_, index) => ({ date: new Date(2024, 3 + index, 20), secondaryBook: "Paper", amount: 10 + index }));
    const paper = { name: "Paper", group: "office" };
    expect(run([...monthly(6), ...others], [paper]).found("stopped").map((item) => [item.label, item.detail])).toEqual([["Rent", "Last on 05-09-24"]]);
    // Nothing else is entered after it: the books are only up to there.
    expect(run(monthly(6)).found("stopped")).toEqual([]);
    expect(run([...monthly(11), { date: new Date(2028, 3, 1), secondaryBook: "Paper" }], [paper]).found("stopped")).toEqual([]);
    const sip = monthly(8, () => ({ secondaryBook: "SIP" })).filter((_, index) => index !== 3);
    expect(run(sip, [{ name: "SIP", group: "Investments", type: "account-book" }], wide).found("instalment").map((item) => item.detail)).toEqual(["Nothing in Jul 2024"]);
    expect(run(monthly(6, (index) => (index === 4 ? { primaryBook: "Cash" } : {}))).found("usual-bank").map((item) => item.detail)).toEqual(["Always SBI in Rent"]);
    const interest = [5, 8, 14].map((month) => ({ date: new Date(2024, month, 30), type: "CR" as const, particular: "Interest" }));
    expect(run([...others, ...interest], [paper]).found("interest-gap").map((item) => item.detail)).toEqual(["None from 30-09-24 to 30-03-25"]);
  });

  it("looks at cash, dues and TDS", () => {
    const { found } = run([
      { secondaryBook: "Cash", amount: 5050 },
      { secondaryBook: "Cash", amount: 5000 },
      { particular: "SMS charges", type: "CR" },
      { particular: "Savings interest", type: "DR" },
      { primaryBook: "Cash", secondaryBook: "Car", amount: 15000 },
      { primaryBook: "Cash", secondaryBook: "Manoj", type: "CR", amount: 15000 },
      { primaryBook: "Cash", secondaryBook: "Manoj", type: "CR", amount: 6000 },
      { primaryBook: "Cash", secondaryBook: "Manoj", amount: 1000 },
      { primaryBook: "Cash", secondaryBook: "HDFC loan", type: "CR", amount: 19000 },
      { primaryBook: "Cash", secondaryBook: "HDFC loan", type: "CR", amount: 19000 },
      { primaryBook: "Cash", secondaryBook: "Gupta", type: "CR", amount: 150000 },
      { primaryBook: "Cash", secondaryBook: "Gupta", type: "CR", amount: 60000 },
      { secondaryBook: "Sharma", type: "CR", amount: 9000, date: new Date(2025, 0, 6) },
      { secondaryBook: "Fees to Mg.", amount: 60000 },
      { secondaryBook: "Fees to Ch.", amount: 60000 },
      { secondaryBook: "Fees to Ch.", amount: 5000, particular: "TDS on fees" },
      { secondaryBook: "Misc. expenses", amount: 90000 },
    ], [
      { name: "Car", group: "Fixed Assets", type: "account-book" },
      { name: "Manoj", group: "Unsecured Loans", type: "account-book" },
      { name: "HDFC loan", group: "Secured Loans", type: "account-book" },
      { name: "Gupta", group: "Sundry Debtors", type: "account-book" },
      { name: "Sharma", group: "Sundry Creditors", type: "account-book" },
      ...["Fees to Mg.", "Fees to Ch.", "Misc. expenses"].map((name) => ({ name, group: "exp" })),
    ], wide);
    expect(found("cash-hundreds").map((item) => item.amount)).toEqual([5050]);
    expect(found("bank-words-side")).toHaveLength(2);
    expect(found("cash-asset").map((item) => item.amount)).toEqual([15000]);
    // ₹15,000 is within the limit; the ₹6,000 after it and the ₹1,000 back are not.
    expect(found("cash-loan-parts").map((item) => [item.label, item.detail, item.entries?.length])).toEqual([["Manoj", "2 in cash while up to ₹21,000 was owed", 2]]);
    expect(found("cash-receipt-parts").map((item) => [item.label, item.amount])).toEqual([["Gupta", 210000]]);
    expect(found("bill-45").map((item) => [item.label, item.detail])).toEqual([["Sharma", "Oldest is of 06-01-25"]]);
    expect(found("tds-fees").map((item) => item.label)).toEqual(["Fees to Mg."]);
    expect(found("misc-high").map((item) => item.detail)).toEqual(["42% of all expenses"]);
  });

  it("finds what is neither income nor expense", () => {
    const expense = ["Car EMI", "Security deposit of flat", "GST challan June", "Credit card bill", "Mediclaim", "Donation to mandir", "Self transfer"];
    const income = ["Loan from Ram", "FD matured", "Income tax refund", "Own funds"];
    const extra = [{ name: "Office", group: "exp" }, { name: "Receipts", group: "Incomes" }, { name: "Home", group: "Drawings" }, { name: "PMSBY", group: "exp" }];
    const { found } = run([
      ...expense.map((particular) => ({ particular, secondaryBook: "Office" })),
      ...income.map((particular) => ({ particular, secondaryBook: "Receipts", type: "CR" as const })),
      { particular: "Paper for office", secondaryBook: "Home" },
      { secondaryBook: "PMSBY" },
      ...["EMI interest", "Rent after TDS", "FD interest on maturity", "Loan interest received"].map((particular, index) => ({ particular, secondaryBook: index > 1 ? "Receipts" : "Office", type: index > 1 ? ("CR" as const) : ("DR" as const) })),
    ], extra, wide);
    const count = (id: string) => found(id).length;
    expect(["emi-expense", "deposit-expense", "tax-expense", "card-bill", "own-insurance", "donation", "own-money", "loan-income", "maturity-income", "tax-refund", "business-drawings"].map((id) => [id, count(id)])).toEqual([
      ["emi-expense", 1], ["deposit-expense", 1], ["tax-expense", 1], ["card-bill", 1], ["own-insurance", 2], ["donation", 1], ["own-money", 2], ["loan-income", 1], ["maturity-income", 1], ["tax-refund", 1], ["business-drawings", 1],
    ]);
    // In the books of a home these are ordinary, also with a maid.
    expect(run([{ particular: "Mediclaim" }, { secondaryBook: "Maid salary" }], [{ name: "Maid salary", group: "exp" }]).found("own-insurance")).toEqual([]);
  });
});

describe("every book and group in every month", () => {
  it("looks at each month end", () => {
    const { found } = run([{ secondaryBook: "Sharma", amount: 5000 }, { secondaryBook: "Sharma", type: "CR", amount: 9000, date: new Date(2024, 7, 1) }], [{ name: "Sharma", group: "Sundry Creditors", type: "account-book" }], wide);
    expect(found("month-wrong-side").map((item) => [item.label, item.detail])).toEqual([["Sharma", "₹5,000 Dr at the end of May 2024"]]);
  });

  it("finds a month on one date, half a statement, and cash just under the limit", () => {
    const days = (month: number, count: number) => Array.from({ length: count }, (_, index) => ({ date: new Date(2024, month, 1 + index * 2), amount: 100 + index }));
    const half = run([...days(3, 14), ...days(4, 14), ...days(5, 4), ...days(6, 14), ...days(7, 14)]);
    expect(half.found("bank-half").map((item) => item.detail)).toEqual(["Nothing after 7 Jun 2024: 4 entries, usually about 14"]);
    expect(run(Array.from({ length: 9 }, (_, index) => ({ amount: 10 + index, primaryBook: "Cash" }))).found("month-one-day").map((item) => item.detail)).toEqual(["9 entries, all on 05-05-24"]);
    const cash = [9500, 9900, 10000, 4000].map((amount, index) => ({ amount, primaryBook: "Cash", date: new Date(2024, 4, 2 + index) }));
    expect(run(cash).found("just-under").map((item) => [item.detail, item.entries?.length])).toEqual([["3 in May 2024", 3]]);
    expect(run(cash.slice(1)).found("just-under")).toEqual([]);
    expect(run(monthly(3, () => ({ amount: 60000 }))).found("rent-tds").map((item) => item.detail)).toEqual(["₹60,000 in Apr 2024"]);
  });

  it("looks at groups month by month, and says it once", () => {
    const names = ["Paper", "Ink"].map((name) => ({ name, group: "office" }));
    const day = (month: number, date: number, secondaryBook: string, amount = 1000) => ({ date: new Date(2024, month, date), secondaryBook, amount });
    const usual = (month: number, count = 8) => Array.from({ length: count }, (_, index) => day(month, 1 + index * 2, index % 2 ? "Paper" : "Ink", 1000 + index));
    const fees = Array.from({ length: 7 }, (_, month) => ({ ...day(3 + month, 9, "Fees"), type: "CR" as const }));
    const all = [...names, { name: "Fees", group: "Incomes" }];
    // Office is under Expenses, and both are empty in July: only the higher one is told.
    const none = run([...[3, 4, 5, 7, 8, 9].flatMap((month) => usual(month)), ...fees], all, wide);
    expect(none.found("group-month-none").map((item) => [item.label, item.detail])).toEqual([["Expenses", "Nothing in Jul 2024"]]);
    const few = run([...[3, 4, 5, 7, 8, 9].flatMap((month) => usual(month, 14)), ...usual(6, 1), ...Array.from({ length: 7 }, (_, month) => Array.from({ length: 20 }, (_, date) => ({ ...day(3 + month, 1 + date, "Fees"), type: "CR" as const }))).flat()], all, wide);
    expect(few.found("group-month-few").map((item) => [item.label, item.detail])).toEqual([["Expenses", "1 in Jul 2024, usually about 14"]]);
    const high = run([...[3, 4, 5, 6, 7, 8].flatMap((month) => [day(month, 5, "Paper", 9000), day(month, 6, "Ink", 9000)]), ...Array.from({ length: 3 }, (_, index) => day(9, 5 + index, ["Paper", "Ink", "Glue"][index], 26000))], [...all, { name: "Glue", group: "office" }], wide);
    expect(high.found("group-month-high").map((item) => [item.label, item.detail])).toEqual([["Office", "₹78,000 in Oct 2024, usually about ₹18,000"]]);
  });

  it("knows groups almost the same, and a total that is off", () => {
    const groups = [...wide, { id: "fuel1", name: "Fuel Expenses", type: "Ledger", group: "exp", balance: 0 }, { id: "fuel2", name: "Fuel", type: "Ledger", group: "exp" }].map((group) => (group.id === "deep" ? { ...group, balance: -900 } : group));
    const { found } = run([{}], [], groups);
    expect(found("group-alike").map((item) => [item.label, item.detail])).toEqual([["Fuel Expenses", "and Fuel"]]);
    expect(found("group-total").map((item) => [item.label, item.detail])).toEqual([["Rooms", "Shows ₹900, its books are ₹1,000"]]);
  });

  it("does not take an opening for something of April", () => {
    const opening = { transacionCategory: "open", secondaryBook: undefined, primaryBook: "Rent", date: new Date(2024, 3, 1), amount: 500000 };
    const ids = run([opening, ...monthly(12)]).findings.map((item) => item.id);
    ["month-high", "amount-changed", "month-expense", "group-month-high", "misc-high"].forEach((id) => expect(ids).not.toContain(id));
  });
});

describe("cash and the law", () => {
  it("names the sections of the year's own Act", () => {
    expect(cashSections(new Date(2025, 3, 1)).expense).toBe("40A(3)");
    expect(cashSections(new Date(2026, 3, 1))).toMatchObject({ expense: "36(4)", taken: "185", repaid: "188", received: "186" });
  });

  it("lets cash from one's own bank and loans of a bank be", () => {
    const { found } = run([
      { primaryBook: "Cash", secondaryBook: "SBI", type: "CR", amount: 250000 },
      { primaryBook: "Cash", secondaryBook: "SBI Car Loan", amount: 25000 },
      { primaryBook: "Cash", secondaryBook: "Manoj", amount: 25000 },
    ], [{ name: "SBI Car Loan", group: "Secured Loans", type: "account-book" }, { name: "Manoj", group: "Unsecured Loans", type: "account-book" }], wide);
    expect(found("cash-269st")).toEqual([]);
    expect(found("cash-loan").map((item) => item.label)).toEqual(["05-05-24 · Manoj"]);
  });
});

describe("no false alarms", () => {
  const words = ["emi-expense", "deposit-expense", "tax-expense", "card-bill", "own-insurance", "donation", "own-money", "loan-income", "maturity-income", "tax-refund", "business-drawings", "saving-expense", "bank-words-side", "amount-said", "amount-digits", "reference-length", "trial", "narration-poor", "misc-high", "ledger-owned", "account-spent", "tds-fees"];
  const quiet = (lines: Partial<L>[], extra: Extra[] = []) => {
    const { findings } = run(lines, extra, wide);
    expect(findings.filter((item) => words.includes(item.id)).map((item) => [item.id, ...item.items.map((found) => found.detail ?? found.label)])).toEqual([]);
  };

  it("lets ordinary narrations be", () => {
    const books = [{ name: "Office", group: "exp" }, { name: "Medical", group: "exp" }, { name: "Valuation fees", group: "Incomes" }, { name: "Home", group: "Drawings" }];
    quiet([
      ...["Card payment to Croma", "Visiting card bill", "Mandir plan prints", "Paid from own account", "GST payment consultant fees", "My share of lift repair", "Non-refundable form fee"].map((particular) => ({ particular, secondaryBook: "Office" })),
      ...["Valuation for loan from SBI", "Annual fees of Rathi School", "Bank fees for report"].map((particular) => ({ particular, secondaryBook: "Valuation fees", type: "CR" as const })),
      ...["Post office form", "Stationery for school"].map((particular) => ({ particular, secondaryBook: "Home" })),
      { particular: "Test", secondaryBook: "Medical" },
      { particular: "Received", secondaryBook: "Cash", amount: 40000 },
    ], books);
  });

  it("knows a number that is not an amount", () => {
    quiet([
      { particular: "Bill no. 1520", amount: 2150 },
      { particular: "Bill 150", amount: 1500 },
      { particular: "Flat 1025", amount: 5210 },
      { particular: "Inv #4,500", amount: 450 },
      { particular: "Year 2015", amount: 1520 },
      { reference: "UPI 9876543210", amount: 1 },
      { reference: "UPI 98765432@ybl", amount: 2 },
      { reference: "Chq 004512 dt 05/04", amount: 3 },
    ]);
    expect(run([{ particular: "Bill of 1520", amount: 2150 }]).found("amount-digits")).toHaveLength(1);
  });

  it("goes by the kind of a book, not only its name", () => {
    quiet([
      { secondaryBook: "Gupta Medical Store", type: "CR" }, { secondaryBook: "Land survey" }, { secondaryBook: "General Insurance", amount: 90000, particular: "Yearly" }, { secondaryBook: "Gym fees", amount: 90000, particular: "Yearly" }, { secondaryBook: "Flat 201 Gupta", type: "CR" },
    ], [
      { name: "Gupta Medical Store", group: "Sundry Creditors", type: "account-book" },
      ...["Land survey", "General Insurance", "Gym fees"].map((name) => ({ name, group: "exp" })),
      { name: "Flat 201 Gupta", group: "Incomes" },
    ]);
  });

  it("asks a wallet for no IFSC and a current account for no interest", () => {
    const lines = [...monthly(12, () => ({ primaryBook: "Paytm Wallet" })), ...monthly(12, () => ({ primaryBook: "HDFC Current A/c", amount: 900 }))];
    const { found } = run(lines, ["Paytm Wallet", "HDFC Current A/c"].map((name) => ({ name, group: "bank", type: "account-book" })));
    expect(found("bank-details").map((item) => item.label)).toEqual(["HDFC Current A/c"]);
    expect(found("bank-interest")).toEqual([]);
  });

  it("does not pair money in with money out, or two tax challans of one bank", () => {
    const { found } = run([{ amount: 18000 }, { amount: 18000, type: "CR", secondaryBook: "Fees" }, ...[5, 8].map((month) => ({ date: new Date(2024, month, 9), reference: "BSR 0510002" }))], [{ name: "Fees", group: "Incomes" }], wide);
    expect(found("maybe-twice")).toEqual([]);
    expect(found("same-reference")).toEqual([]);
  });

  it("knows that the parts of one payment are not the same entry twice", () => {
    const half = { amount: 6000, reference: "UPI 633912345678", particular: "Shop and home, UPI 633912345678" };
    const books = [{ name: "Home Rent", group: "exp" }, { name: "Shop Rent", group: "exp" }];
    const twice = (split?: string) => run([{ ...half, split, secondaryBook: "Home Rent" }, { ...half, split, secondaryBook: "Shop Rent" }], books).found;
    ["maybe-twice", "same-reference", "number-twice"].forEach((id) => {
      expect([id, twice()(id).length > 0]).toEqual([id, true]);
      expect([id, twice("one")(id)]).toEqual([id, []]);
    });
    // The same number on a third entry is still worth a look.
    const third = run([{ ...half, split: "one", secondaryBook: "Home Rent" }, { ...half, split: "one", secondaryBook: "Shop Rent" }, { ...half, date: new Date(2024, 5, 20) }], books).found;
    expect(third("same-reference").length).toBeGreaterThan(0);
  });
});

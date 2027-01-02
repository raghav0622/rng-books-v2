import { describe, expect, it } from "vitest";
import type { ReportConfig } from "@/core/report-pdf/config";
import { PAGE } from "@/core/report-pdf/look";
import { makeReport } from "@/core/report-pdf/report";
import { transferParts } from "@/core/report-pdf/transfers";
import { yearForPeriod } from "@/core/report/periodYear";
import { assembleYear } from "@/core/year/watch";
import { expectNeat, readPaper } from "./helpers/readPaper";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, emptyYearData, makeDraft } from "./helpers/yearFixture";

const company = { id: "c", name: "Asha Sharma", panCard: "ABCPE1234F", fy: [], userId: "u" };
const FEES = ["Interior fees, Rathi bungalow", "", "UPI/112233445566778899/PAYMENTFROMPHONE@okicici/ASHA SHARMA/SBIN0001234", "Milk, vegetables and what else was needed in the kitchen for the guests of the week"];

/** Two banks, cash, loans and as many heads and entries as asked for. */
function year({ heads = 12, perMonth = 9, months = 12 } = {}) {
  const draft = makeDraft(emptyYearData({ name: "2026-27", fyStart: new Date(2026, 3, 1), fyEnd: new Date(2027, 2, 31) }));
  const group = (name: string, type: "Account" | "Ledger", summarize = false) =>
    draft.createGroup({ name, type, summarize, group: type === "Account" ? BALANCE_SHEET_GROUP_ID : CAPITAL_ACCOUNT_GROUP_ID } as never).id;
  const [banks, cash, loans, income, home, car] = [group("Bank Accounts", "Account", true), group("Cash-in-Hand", "Account"), group("Unsecured Loans", "Account"), group("Direct Incomes", "Ledger"), group("Indirect Expenses", "Ledger"), group("Vehicle Expenses", "Ledger", true)];
  const accounts = [
    draft.createAccount({ name: "HDFC Current A/c", group: banks, accountNumber: "50200012345678", ifscCode: "HDFC0001234" } as never),
    draft.createAccount({ name: "SBI Savings A/c", group: banks }),
    draft.createAccount({ name: "Cash", group: cash }),
    draft.createAccount({ name: "Loan from Manoj Kumar Sharma and Sons", group: loans }),
  ];
  const ledgers = Array.from({ length: heads }, (_, i) => draft.createLedger({ name: i < 2 ? `Professional Fees ${i + 1}` : i < 4 ? `Petrol, car ${i - 1}` : `Head of expense ${i + 1}`, group: i < 2 ? income : i < 4 ? car : home }));
  draft.createSpecialVoucher({ primaryBook: accounts[0].id, primaryBookType: "account-book", transacionCategory: "open", type: "CR", amount: 250000, date: new Date(2026, 3, 1), particular: "Opening balance" } as never);
  let made = 0;
  const post = (month: number, day: number, a: string, b: string, kind: "ledger-book" | "account-book", type: "CR" | "DR", amount: number) => {
    draft.createSimpleVoucher({ date: new Date(2026, 3 + month, day), amount, type, primaryBook: a, primaryBookType: "account-book", secondaryBook: b, secondaryBookType: kind, particular: FEES[made % 4] } as never);
    made += 1;
  };
  for (let month = 0; month < months; month += 1) {
    for (let i = 0; i < perMonth; i += 1) {
      const head = ledgers[(month + i) % ledgers.length];
      post(month, 1 + ((i * 3) % 27), accounts[i % 3].id, head.id, "ledger-book", ledgers.indexOf(head) < 2 ? "CR" : "DR", 137.5 + 1311 * i + month * 17);
    }
    post(month, 28, accounts[2].id, accounts[0].id, "account-book", "CR", 5000 + month);
    if (month === 1) post(month, 9, accounts[3].id, accounts[1].id, "account-book", "DR", 200000);
  }
  return { ...assembleYear(draft.data), company } as never as Parameters<typeof makeReport>[0];
}

type Books = { [name: string]: number | Books };
/** Groups that a statement shows as one line, with what each of their books stands at: minus is a payment. */
const grouped = (ledgers: Books, accounts: Books = {}) => {
  const draft = makeDraft(emptyYearData({ name: "2026-27", fyStart: new Date(2026, 3, 1), fyEnd: new Date(2027, 2, 31) }));
  const cash = draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID } as never).id;
  const make = (type: "Account" | "Ledger", books: Books, group: string, summarize: boolean) =>
    Object.entries(books).forEach(([name, own]) => {
      if (typeof own === "object") return make(type, own, draft.createGroup({ name, type, summarize, group } as never).id, false);
      const { id } = type === "Account" ? draft.createAccount({ name, group } as never) : draft.createLedger({ name, group } as never);
      const [from, to, kind] = type === "Account" ? [id, cash, "account-book"] : [cash, id, "ledger-book"];
      draft.createSimpleVoucher({ date: new Date(2026, 5, 3), amount: Math.abs(own), type: own > 0 ? "CR" : "DR", primaryBook: from, primaryBookType: "account-book", secondaryBook: to, secondaryBookType: kind, particular: "" } as never);
    });
  make("Ledger", ledgers, CAPITAL_ACCOUNT_GROUP_ID, true);
  make("Account", accounts, BALANCE_SHEET_GROUP_ID, true);
  return { ...assembleYear(draft.data), company } as never as ReturnType<typeof year>;
};
/** So many books of one name, all of them payments; or receipts. */
const wages = (count: number, name = "Wages", amount = -1000) => Object.fromEntries(Array.from({ length: count }, (_, i) => [`${name} ${i + 1}`, amount - i]));

const all = (fy: ReturnType<typeof year>) => [...fy.accounts, ...fy.ledgers].map((book) => book.id);
const none = { statements: false, summaries: false, entries: false, index: false };
const full = (fy: ReturnType<typeof year>): ReportConfig => ({ title: "Annual report", statements: true, summaries: true, entries: true, index: true, transfers: true, months: true, bookIds: all(fy) });
const kinds: Record<string, (fy: ReturnType<typeof year>) => ReportConfig> = {
  full,
  "all summaries": (fy) => ({ ...none, title: "Summary", index: true, transfers: true, bookIds: all(fy), bookSummary: { separate: true, combined: true, nested: true } }),
  "combined without entries": (fy) => ({ ...none, title: "Summary", bookIds: all(fy), bookSummary: { separate: false, combined: true } }),
  balances: (fy) => ({ ...none, title: "Custom report", statements: true, index: true, bookIds: all(fy) }),
  "one account": (fy) => ({ ...none, title: "Account statement", entries: true, bookIds: [fy.accounts[0].id], bookSummary: { separate: true, combined: false } }),
  "one ledger": (fy) => ({ ...none, title: "Ledger statement", entries: true, bookIds: [fy.ledgers[3].id], bookSummary: { separate: true, combined: false } }),
  "summary of one": (fy) => ({ ...none, title: "Account summary", bookIds: [fy.accounts[2].id], bookSummary: { separate: true, combined: false } }),
  "entries alone": (fy) => ({ ...none, title: "Custom report", entries: true, bookIds: all(fy).slice(0, 3) }),
};

describe("the PDF report", () => {
  const sizes = { usual: year(), small: year({ heads: 5, perMonth: 1, months: 3 }), large: year({ heads: 60, perMonth: 40 }), empty: year({ heads: 4, perMonth: 0, months: 0 }) };

  Object.entries(sizes).forEach(([size, fy]) =>
    Object.entries(kinds).forEach(([kind, config]) =>
      it(`${kind}, ${size} books: everything is on its page and nothing over another`, () => {
        const paper = makeReport(fy, config(fy));
        expectNeat(paper);
      })
    )
  );

  /** No page ends in its upper part, unless the next begins what always has a page of its own. The entries do only when at least half of it is full, and so does the summary of a long account, which is never cut. */
  const expectFull = (paper: ReturnType<typeof makeReport>, mostly = /^(Accounts|Ledgers|Cash)$/) => {
    const own = /^(Contents|Balance Sheet|Capital A\/c)$/;
    const { said } = readPaper(paper);
    const bodies = paper.pages.map((_, at) => said.filter((one) => one.page === at + 1 && one.base > PAGE.top && one.base < PAGE.height - 28).sort((a, b) => a.base - b.base || a.from - b.from));
    bodies.slice(0, -1).forEach((body, at) => {
      if (own.test(bodies[at + 1][0].words)) return;
      const full = (body[body.length - 1].base - PAGE.top) / (PAGE.height - PAGE.top - PAGE.bottom);
      const next = bodies[at + 1][0].words;
      expect(full, `page ${at + 1} of ${paper.pages.length}, before "${next}"`).toBeGreaterThan(mostly.test(next) ? 0.48 : 0.6);
    });
  };

  it("leaves no page half empty, unless the next begins what always has a page of its own", () => {
    const years = [...Object.values(sizes), year({ heads: 25, perMonth: 14 }), year({ heads: 33, perMonth: 21, months: 9 })];
    years.forEach((fy) => Object.values(kinds).forEach((config) => expectFull(makeReport(fy, config(fy)))));
  });

  it("leaves no page half empty between groups of many books either", () => {
    const years = [
      grouped({ Interest: { "Bank interest": 599 }, Site: wages(70, "Site"), Studio: { ...wages(40), Fees: 90000 }, Tax: wages(66, "Tax", 5000) }, { Banks: { ...wages(30, "Bank", 7000), Overdraft: -9000 }, Loans: wages(80, "Loan"), Stock: wages(52, "Stock", 4000) }),
      grouped({ Gifts: wages(3, "Gift"), Home: wages(58, "Home"), Rent: { ...wages(33, "Rent", 9000), ...wages(31) } }, { Assets: wages(47, "Asset", 8000), Deposits: { FD: 70000 } }),
      grouped({ Food: wages(9, "Food"), Home: wages(44, "Home"), Office: { ...wages(29, "Office"), Refund: 800 }, Studio: { ...wages(26), ...wages(24, "Fees", 9000) } }, { Banks: wages(21, "Bank", 7000), Friends: { ...wages(28, "Given", 500), ...wages(27, "Taken") } }),
    ];
    years.forEach((fy) => [true, false].forEach((statements) => expectFull(makeReport(fy, { ...none, title: "Statements", statements, summaries: true, bookIds: [] }))));
  });

  it("prints every entry of every book, once in each of its books", () => {
    const fy = sizes.usual;
    const { said } = readPaper(makeReport(fy, { ...none, title: "Entries", entries: true, bookIds: all(fy) }));
    const wanted = [...fy.accounts, ...fy.ledgers].flatMap((book) => (book.transactions as { transacionCategory: string; nextBalance: number }[]).filter((entry) => entry.transacionCategory !== "open"));
    const dates = said.filter((one) => /^\d\d (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/.test(one.words));
    expect(dates).toHaveLength(wanted.length);
  });

  it("gives in its contents the page on which each part and each book begins", () => {
    const fy = sizes.usual;
    const paper = makeReport(fy, full(fy));
    const { said, links } = readPaper(paper);
    const contents = links.filter((link) => link.page === 1);
    expect(contents.map((link) => link.to)).toEqual(expect.arrayContaining(["balance-sheet", "capital-account", "months", "account-transfers", "book-" + fy.accounts[0].id, "book-" + fy.ledgers[7].id]));
    contents.forEach((link) => {
      const number = said.filter((one) => one.page === 1 && one.base > link.y && one.base < link.y + link.h && one.from >= link.x && one.to <= link.x + link.w).pop()!;
      const mark = paper.marks!.find((one) => one.id === link.to)!;
      expect(number.words).toBe(String(mark.page));
      const name = mark.name.split(" ")[0];
      expect(said.some((one) => one.page === mark.page && one.words.includes(name))).toBe(true);
    });
    // Every link leads somewhere.
    links.forEach((link) => expect(paper.marks!.some((mark) => mark.id === link.to), link.to).toBe(true));
  });

  it("leads from the contents to every part of the summaries, also where one begins on a new page", () => {
    Object.values(sizes).forEach((fy) => {
      const paper = makeReport(fy, kinds["all summaries"](fy));
      const { said, links } = readPaper(paper);
      links.forEach((link) => expect(paper.marks!.some((mark) => mark.id === link.to), link.to).toBe(true));
      paper.marks!.filter((mark) => mark.id.endsWith("-entries")).forEach((mark) => expect(said.some((one) => one.page === mark.page && one.words === mark.name), mark.name).toBe(true));
    });
  });

  it("puts both statements on one page when they fit there, else each on its own", () => {
    const pageOf = (fy: ReturnType<typeof year>, id: string) => makeReport(fy, { ...none, title: "Statements", statements: true, summaries: true, bookIds: [] }).marks!.find((mark) => mark.id === id)!.page;
    expect([pageOf(sizes.small, "balance-sheet"), pageOf(sizes.small, "capital-account")]).toEqual([1, 1]);
    expect([pageOf(sizes.large, "balance-sheet"), pageOf(sizes.large, "capital-account")]).toEqual([1, 2]);
  });

  describe("the groups under a statement, with every book of theirs", () => {
    const middle = PAGE.width / 2;
    /** Where the words of one group's card are: from its name to its net balance. */
    const cardOf = (fy: ReturnType<typeof year>, name: string) => {
      const { said } = readPaper(makeReport(fy, full(fy)));
      const begin = said.findIndex((one, at) => one.words === name && /^\d+ books?$/.test(said[at + 1]?.words ?? ""));
      const end = said.findIndex((one, at) => at > begin && one.words === "Net balance");
      const card = said.slice(begin, end + 2);
      return { card, find: (words: string) => card.find((one) => one.words === words)! };
    };

    it("has Dr on the left and Cr on the right, not one over the other", () => {
      const fy = grouped({ Interest: { "Bank interest": 599 }, Studio: { "Fees, Rathi": 90000, "Fees, Verma": 57000, ...wages(15) } });
      const { card, find } = cardOf(fy, "Studio");
      expect(find("Dr").base).toBe(find("Cr").base);
      expect(find("Dr").to).toBeLessThan(middle);
      expect(find("Cr").from).toBeGreaterThan(middle);
      Object.keys(wages(15)).forEach((name) => expect(find(name).to, name).toBeLessThan(middle));
      ["Fees, Rathi", "Fees, Verma"].forEach((name) => expect(find(name).from, name).toBeGreaterThan(middle));
      // Both sides begin on one line.
      expect(find("Fees, Rathi").base).toBe(find("Wages 1").base);
      // What each side comes to, and the difference.
      expect(card.map((one) => one.words)).toEqual(expect.arrayContaining(["15,105.00", "1,47,000.00", "1,31,895.00 Cr"]));
    });

    it("has what is owed on the left and what is there on the right, as the Balance Sheet above it", () => {
      const fy = grouped({}, { Banks: { "Bank one": 40000, "Bank two": 2500, "Overdraft": -9000 }, Deposits: { "Fixed deposit": 70000 } });
      const { find } = cardOf(fy, "Banks");
      expect(find("Overdraft").to).toBeLessThan(middle);
      ["Bank one", "Bank two"].forEach((name) => expect(find(name).from, name).toBeGreaterThan(middle));
      expect(find("Overdraft").base).toBe(find("Bank one").base);
    });

    it("puts the books of a very long side in two lists, the other side still beside them", () => {
      const fy = grouped({ Studio: { "Fees, Rathi": 90000, "Fees, Verma": 57000, ...wages(60) }, Rent: { Repairs: -900, ...wages(60, "Shop", 5000) } });
      // Whichever is the long one: Dr on the left in one group, Cr on the right in the other.
      [["Studio", "Wages 1", "Wages 31", "Fees, Rathi"], ["Rent", "Repairs", "Shop 1", "Shop 31"]].forEach(([name, ...books]) => {
        const { find } = cardOf(fy, name);
        const [first, second, third] = books.map(find);
        expect([second.base, third.base]).toEqual([first.base, first.base]);
        expect(second.from).toBeGreaterThan(first.to);
        expect(third.from).toBeGreaterThan(second.to);
        expect([find("Dr").from, find("Cr").from]).toEqual([first.from, (name === "Studio" ? third : second).from]);
      });
    });

    it("keeps a long side with groups in it in one list where two would leave no room for the names", () => {
      const fy = grouped({ Studio: { "Fees, Rathi": 90000, Wages: Object.fromEntries(Object.entries(wages(60)).map(([name, amount]) => [name, amount * 98765])) } });
      const { card, find } = cardOf(fy, "Studio");
      expectNeat(makeReport(fy, full(fy)));
      // No name is broken into bits.
      Object.keys(wages(60)).forEach((name) => expect(card.some((one) => one.words === name), name).toBe(true));
      expect(find("Wages 31").base).toBeGreaterThan(find("Wages 1").base);
    });

    it("shows a group with one book on each side without totals that only say the same again", () => {
      const fy = grouped({ Rent: { "Shop rent": 96000, "House tax": -4200 } });
      const { card } = cardOf(fy, "Rent");
      expect(card.map((one) => one.words)).toEqual(expect.arrayContaining(["House tax", "Shop rent", "91,800.00 Cr"]));
      expect(card.some((one) => one.words === "Total")).toBe(false);
    });

    it("has a long name on two lines rather than over the number of its books", () => {
      const long = "Expenses of the house and of the parents who live in the other one";
      const fy = grouped({ [long]: { Food: -100, Milk: -200 }, [long + " too"]: { Gas: -300, Water: -400 } });
      const paper = makeReport(fy, full(fy));
      expectNeat(paper);
      const words = readPaper(paper).said.map((one) => one.words).join(" ");
      expect(words).toContain(long + " 2 books");
      expect(words).toContain(long + " too 2 books");
    });

    it("goes on over the page with both sides and their names again when it is longer than a page", () => {
      const fy = grouped({ Interest: { "Bank interest": 599 }, Studio: { "Fees, Rathi": 90000, ...wages(190) } });
      const paper = makeReport(fy, full(fy));
      expectNeat(paper);
      const { said } = readPaper(paper);
      const pages = Array.from(new Set(said.filter((one) => /^Wages \d+$/.test(one.words) && one.size > 7 && one.page > 1).map((one) => one.page)));
      const goesOn = said.find((one, at) => one.words === "Studio" && said[at + 1].words === "continued")!;
      expect(pages).toContain(goesOn.page);
      expect(said.some((one) => one.page === goesOn.page && one.words === "Dr" && one.base > goesOn.base && one.base < goesOn.base + 30)).toBe(true);
    });
  });

  describe("a report with only a few books after the statements", () => {
    // The statements fill the first page.
    const fy = year({ heads: 20, perMonth: 9, months: 9 });
    const [, savings, cash] = fy.accounts;
    const report = (own: Partial<ReportConfig>, ...books: { id: string }[]) => {
      const paper = makeReport(fy, { ...none, title: "Custom report", statements: true, entries: true, bookIds: books.map((book) => book.id), bookSummary: { separate: true, combined: false }, ...own });
      expectNeat(paper);
      expectFull(paper, /^(Accounts|Ledgers|Cash)$/);
      const { said } = readPaper(paper);
      return { pages: paper.pages.length, page: (id: string) => paper.marks!.find((mark) => mark.id === id)?.page, count: (words: string) => said.filter((one) => one.page > 1 && one.words === words).length };
    };

    it("has the entries under their summaries, not on a page more", () => {
      const { pages, page } = report({}, savings, cash);
      expect([page("summaries-accounts"), page("accounts")]).toEqual([2, 2]);
      expect(pages).toBe(3);
    });

    it("has the figures, the summary and the entries of one book under one heading", () => {
      const { pages, page, count } = report({}, cash);
      expect(pages).toBe(2);
      expect(page("book-" + cash.id)).toBe(2);
      expect([page("summaries-accounts"), page("accounts")]).toEqual([undefined, undefined]);
      expect([count("Cash") - count("continued"), count("Opening balance"), count("Particulars")]).toEqual([1, 1, 2]);
    });

    it("has nothing that was not asked for with one book", () => {
      expect(report({ entries: false }, cash).page("summaries-accounts")).toBe(2);
      expect(report({ bookSummary: undefined }, cash).page("accounts")).toBe(2);
    });
  });

  it("never has the index page with anything else, and the ledgers after the accounts", () => {
    const fy = sizes.usual;
    const paper = makeReport(fy, full(fy));
    const page = (id: string) => paper.marks!.find((mark) => mark.id === id)!;
    expect(paper.marks!.filter((mark) => mark.page === 1).map((mark) => mark.id)).toEqual(["contents"]);
    // Nor when the entries are all there is.
    const entries = makeReport(fy, { ...none, title: "Entries", entries: true, index: true, bookIds: all(fy) });
    expect(entries.marks!.filter((mark) => mark.page === 1).map((mark) => mark.id)).toEqual(["contents"]);
    expect(entries.marks!.find((mark) => mark.id === "accounts")).toMatchObject({ page: 2, y: 0 });
    // The contents take no second page while one is enough.
    Object.values(sizes).forEach((some) => {
      const marks = makeReport(some, full(some)).marks!;
      const contents = marks.find((mark) => mark.id === "contents");
      expect(marks.find((mark) => mark.id === "balance-sheet")!.page).toBe(contents ? 2 : 1);
    });
    expect(page("ledgers").page).toBeGreaterThan(page("account-transfers").page - 1);
    expect(page("account-transfers").page).toBeGreaterThanOrEqual(page("accounts").page);
  });

  it("says the dates and the page on every page", () => {
    const fy = yearForPeriod(sizes.usual as never, new Date(2026, 6, 1), new Date(2026, 8, 30)) as never as ReturnType<typeof year>;
    const paper = makeReport(fy, full(fy));
    const { said } = readPaper(paper);
    paper.pages.forEach((_, at) => {
      const words = said.filter((one) => one.page === at + 1).map((one) => one.words);
      expect(words).toContain("01-07-26 to 30-09-26");
      expect(words).toContain(`Page ${at + 1} of ${paper.pages.length}`);
    });
  });

  it("says without colours too that more went out than came", () => {
    const fy = sizes.usual;
    const { said } = readPaper(makeReport(fy, { ...none, title: "Months", statements: true, months: true, bookIds: all(fy) }));
    const at = said.findIndex((one) => one.words === "In less out");
    const net = said.slice(at + 1).filter((one) => one.base === said[at].base && one.page === said[at].page);
    expect(net.length).toBeGreaterThan(5);
    expect(net.some((one) => /^−[\d,]+$/.test(one.words))).toBe(true);
  });

  it("has an account to account entry on two lines: its narration stands before the amount of the second", () => {
    const names = new Map([["to", "Plotter & Prints"], ["from", "HDFC Current A/c"]]);
    const couple = (narration: string) => {
      const [part] = transferParts({ names } as never, [{ id: "1", date: new Date(2026, 7, 10), from: "from", to: "to", amount: 4660, narration }] as never, "transfers");
      return part.sections![0].rows[0].h;
    };
    expect(couple("Plotter bill, UPI 612309285340")).toBe(couple(""));
    expect(couple("Plotter bill paid for the drawings of the second floor, ref UPI 612309285340, the rest next month")).toBeGreaterThan(couple(""));
  });

  it("reads each account to account entry as a couple whose net is nothing", () => {
    const fy = sizes.usual;
    const { said } = readPaper(makeReport(fy, { ...none, title: "Transfers", transfers: true, entries: true, bookIds: all(fy) }));
    const total = 12 * 5000 + 66 + 200000;
    const words = said.map((one) => one.words);
    expect(words.filter((one) => one === new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2 }).format(total))).toHaveLength(2);
    expect(words[words.indexOf("Net balance (Dr less Cr)") + 1]).toBe("0.00");
  });
});

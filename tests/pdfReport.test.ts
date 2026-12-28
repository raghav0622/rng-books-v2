import { describe, expect, it } from "vitest";
import type { ReportConfig } from "@/core/report-pdf/config";
import { PAGE } from "@/core/report-pdf/look";
import { makeReport } from "@/core/report-pdf/report";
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

  it("leaves no page half empty, unless the next begins what always has a page of its own", () => {
    const own = /^(Contents|Balance Sheet|Capital A\/c|Accounts|Ledgers)$/;
    const years = [...Object.values(sizes), year({ heads: 25, perMonth: 14 }), year({ heads: 33, perMonth: 21, months: 9 })];
    years.forEach((fy) =>
      Object.values(kinds).forEach((config) => {
        const paper = makeReport(fy, config(fy));
        const { said } = readPaper(paper);
        const bodies = paper.pages.map((_, at) => said.filter((one) => one.page === at + 1 && one.base > PAGE.top && one.base < PAGE.height - 28).sort((a, b) => a.base - b.base || a.from - b.from));
        bodies.slice(0, -1).forEach((body, at) => {
          if (own.test(bodies[at + 1][0].words)) return;
          const full = (body[body.length - 1].base - PAGE.top) / (PAGE.height - PAGE.top - PAGE.bottom);
          expect(full, `page ${at + 1} of ${paper.pages.length}, before "${bodies[at + 1][0].words}"`).toBeGreaterThan(0.6);
        });
      })
    );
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

  it("puts both statements on one page when they fit there, else each on its own", () => {
    const pageOf = (fy: ReturnType<typeof year>, id: string) => makeReport(fy, { ...none, title: "Statements", statements: true, summaries: true, bookIds: [] }).marks!.find((mark) => mark.id === id)!.page;
    expect([pageOf(sizes.small, "balance-sheet"), pageOf(sizes.small, "capital-account")]).toEqual([1, 1]);
    expect([pageOf(sizes.large, "balance-sheet"), pageOf(sizes.large, "capital-account")]).toEqual([1, 2]);
  });

  it("begins the entries on a new page, and never the index page with anything else", () => {
    const fy = sizes.usual;
    const paper = makeReport(fy, full(fy));
    const page = (id: string) => paper.marks!.find((mark) => mark.id === id)!;
    expect(paper.marks!.filter((mark) => mark.page === 1).map((mark) => mark.id)).toEqual(["contents"]);
    ["accounts", "ledgers"].forEach((id) => expect(page(id).y).toBe(0));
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

  it("reads each account to account entry as a couple whose net is nothing", () => {
    const fy = sizes.usual;
    const { said } = readPaper(makeReport(fy, { ...none, title: "Transfers", transfers: true, entries: true, bookIds: all(fy) }));
    const total = 12 * 5000 + 66 + 200000;
    const words = said.map((one) => one.words);
    expect(words.filter((one) => one === new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2 }).format(total))).toHaveLength(2);
    expect(words[words.indexOf("Net balance (Dr less Cr)") + 1]).toBe("0.00");
  });
});

import { describe, expect, it } from "vitest";
import type { Brs } from "@/core/bank/brs";
import { brsPaper } from "@/core/bank/brsPaper";
import type { Letter, LetterLine } from "@/core/letters/confirmation";
import { type LetterProps, letterPaper } from "@/core/letters/letterPaper";
import { SIDE } from "@/core/report-pdf/smallPaper";
import { expectNeat, readPaper } from "./helpers/readPaper";

const NOTES = ["By NEFT (412233)", "SBI Savings A/c", "UPI/112233445566778899/PAYMENTFROMPHONE@okicici/ASHA SHARMA/SBIN0001234", "Milk, vegetables and what else was needed in the kitchen for the guests of the week, paid in two parts, the second of them in cash"];
const words = (paper: ReturnType<typeof letterPaper>) => readPaper(paper).said.map((one) => one.words);

function letterWith(count: number): Letter {
  const letter: Letter = { opening: 60000, dr: 0, cr: 0, closing: 60000, lines: [] };
  for (let i = 0; i < count; i += 1) {
    const [dr, cr] = i % 3 ? [0, 900.5 + i] : [1250 + i, 0];
    letter.dr += dr;
    letter.cr += cr;
    letter.closing += dr - cr;
    letter.lines.push({ date: new Date(2026, 3 + Math.floor(i / 27), 1 + (i % 27)), text: NOTES[i % 4], dr, cr, balance: letter.closing } as LetterLine);
  }
  return letter;
}
const props = (count: number, more: Partial<LetterProps> = {}): LetterProps => ({
  letter: letterWith(count), kind: "account", company: "Asha Sharma", pan: "ABCPE1234F", party: "Ravi Traders", address: "12, Gandhi Marg\nSri Ganganagar", partyPan: "AAAPL1234C",
  from: new Date(2026, 3, 1), asOn: new Date(2026, 11, 28), entries: true, ...more,
});

describe("the letter that asks a party to confirm its balance", () => {
  it("is neat with few or many entries, and with long names", () => {
    [0, 1, 12, 60, 300].forEach((count) => expectNeat(letterPaper(props(count)), SIDE));
    const long = "Shree Ganesh Building Materials, Hardware and General Order Suppliers Private Limited";
    expectNeat(letterPaper(props(12, { company: long, party: long, address: long + "\n" + long, partyPan: "" })), SIDE);
    expectNeat(letterPaper(props(12, { letter: { ...letterWith(12), opening: 12345678.5, closing: -987654321.25 } })), SIDE);
  });

  it("says the balance in figures and in words, and who owes whom", () => {
    const said = words(letterPaper(props(0)));
    expect(said).toContain("Confirmation of balance on 28 Dec 2026");
    expect(said.join(" ")).toContain("60,000.00 Dr");
    expect(said).toContain("receivable from you");
    expect(said.join(" ")).toMatch(/Sixty Thousand/i);
    expect(words(letterPaper(props(0, { letter: { opening: 0, dr: 0, cr: 0, closing: 0, lines: [] } })))).toContain("nothing due on either side");
  });

  it("has a place for both to sign, and their PAN when it is known", () => {
    const said = words(letterPaper(props(3)));
    ["For Asha Sharma", "Confirmed by Ravi Traders", "Our balance", "PAN", "AAAPL1234C", "Signature", "Signature and stamp", "PAN ABCPE1234F"].forEach((one) => expect(said).toContain(one));
  });

  it("prints every entry once, under the table's headings on every page", () => {
    const paper = letterPaper(props(90));
    const { said } = readPaper(paper);
    expect(paper.pages.length).toBeGreaterThan(1);
    expect(said.filter((one) => /^\d\d-\d\d-\d\d$/.test(one.words))).toHaveLength(90 + 2);
    paper.pages.forEach((_, at) => expect(said.filter((one) => one.page === at + 1 && one.words === "Balance ₹")).toHaveLength(1));
    expect(said.filter((one) => one.words === `Page 2 of ${paper.pages.length}`)).toHaveLength(1);
  });

  it("shows only the totals when asked for no entries, on one page without a number", () => {
    const paper = letterPaper(props(90, { entries: false }));
    const { said } = readPaper(paper);
    expect(paper.pages).toHaveLength(1);
    expect(said.filter((one) => /^\d\d-\d\d-\d\d$/.test(one.words))).toHaveLength(2);
    expect(said.some((one) => one.words.startsWith("Page "))).toBe(false);
  });
});

const items = (count: number) => Array.from({ length: count }, (_, i) => ({ date: new Date(2026, 8, 1 + (i % 30)), text: NOTES[i % 4], amount: 137.25 * (i + 1) }));
const brs = (count: number, more: Partial<Brs> = {}): Brs => ({
  asOn: new Date(2026, 8, 30), bookBalance: 80000, notPresented: items(count), notCredited: items(1), bankCredits: items(count), bankDebits: items(2),
  differences: [{ date: new Date(2026, 8, 3), text: "Petrol", amount: 24.5 }, { date: new Date(2026, 8, 4), text: "Rent", amount: -90 }], workedOut: 84120.5, bankBalance: 84120.5, unexplained: 0, ...more,
});

describe("the bank reconciliation", () => {
  const paper = (one: Brs) => brsPaper({ brs: one, account: "SBI Savings A/c", company: "Asha Sharma" });

  it("is neat with few or many lines", () => {
    [0, 3, 40, 200].forEach((count) => expectNeat(paper(brs(count)), SIDE));
    expectNeat(paper(brs(5, { bookBalance: -987654321.25, workedOut: 12345678.5, bankBalance: null, unexplained: null })), SIDE);
  });

  it("goes from the books' balance to the bank's, every item once", () => {
    const { said } = readPaper(paper(brs(4)));
    const all = said.map((one) => one.words);
    expect(all).toContain("Bank reconciliation of SBI Savings A/c on 30 Sep 2026");
    ["Balance as per books", "Add: cheques issued, not yet presented", "Less: deposits not yet credited by the bank", "Add: credited by the bank, not in books", "Less: debited by the bank, not in books", "Balance as per bank, worked out", "Balance on the bank statement"].forEach((one) => expect(all).toContain(one));
    expect(all.filter((one) => /^\d\d-\d\d-\d\d$/.test(one))).toHaveLength(4 + 1 + 4 + 2 + 2);
    expect(all).toContain("Reconciled");
    // What takes away says so without colour too.
    expect(all).toContain("− 90.00");
  });

  it("says what is not explained", () => {
    expect(readPaper(paper(brs(2, { unexplained: 500 }))).said.map((one) => one.words)).toContain("₹ 500.00 not explained");
    const silent = readPaper(paper(brs(2, { bankBalance: null, unexplained: null }))).said.map((one) => one.words);
    expect(silent.some((one) => /explained|Reconciled|on the bank statement/.test(one))).toBe(false);
  });
});

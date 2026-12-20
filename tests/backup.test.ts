import { describe, expect, it } from "vitest";
import { freeCompanyName, parseBackup, prepareRestore, serializeBackup } from "@/core/backup/format";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";
import { assembleYear } from "@/core/year/watch";

function sample() {
  const draft = makeDraft();
  const bank = draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID });
  const rent = draft.createLedger({ name: "Rent", group: CAPITAL_ACCOUNT_GROUP_ID });
  draft.createSimpleVoucher({
    amount: 500.5, date: new Date(2024, 4, 1), type: "DR", particular: "2024-05-01T10:00:00",
    primaryBook: bank.id, primaryBookType: "account-book",
    secondaryBook: rent.id, secondaryBookType: "ledger-book",
  });
  const { company, ...fy } = assembleYear(draft.data);
  return { company, fy };
}

describe("backup", () => {
  it("comes back the same, dates as dates and date-like text as text", () => {
    const { company, fy } = sample();
    const back = parseBackup(serializeBackup(company, [fy]));
    expect(back.years[0].fyStart).toEqual(fy.fyStart);
    expect(back.years[0].transactions).toEqual(fy.transactions);
    expect(back.years[0].transactions[0].particular).toBe("2024-05-01T10:00:00");
    expect(back.years[0].accounts).toEqual(fy.accounts);
  });

  it("refuses files that are not a complete backup", () => {
    const { company, fy } = sample();
    expect(() => parseBackup("hello")).toThrow(/not an RNG Books backup/);
    expect(() => parseBackup('{"app":"other"}')).toThrow(/not an RNG Books backup/);
    expect(() => parseBackup("null")).toThrow(/not an RNG Books backup/);
    const newer = serializeBackup(company, [fy]).replace('"version":1', '"version":99');
    expect(() => parseBackup(newer)).toThrow(/newer version/);
    const broken = { ...fy, ledgers: undefined } as unknown as typeof fy;
    expect(() => parseBackup(serializeBackup(company, [broken]))).toThrow(/incomplete/);
  });

  it("restores as a new company owned by the signed-in user", () => {
    const { company, fy } = sample();
    let n = 0;
    const out = prepareRestore(parseBackup(serializeBackup(company, [fy])), {
      userId: "someone-else", takenNames: ["test co"], newId: () => `new-id-${++n}`,
    });
    expect(out.company.name).toBe("Test Co (restored)");
    expect(out.company.id).not.toBe(company.id);
    expect(out.company.userId).toBe("someone-else");
    expect(out.years[0].id).not.toBe(fy.id);
    expect(out.years[0].userId).toBe("someone-else");
    expect(out.years[0].companyId).toBe(out.company.id);
    expect(out.company.fy.map((y) => y.id)).toEqual([out.years[0].id]);
  });

  it("does not link a restored entry to the first company's bill files", () => {
    const { company, fy } = sample();
    const bills = [{ path: "bills/u/y/e/a.jpg", name: "a", size: 1, contentType: "image/jpeg" }];
    fy.transactions.forEach((row) => (row.bills = bills));
    fy.accounts.forEach((book) => book.transactions.forEach((row) => (row.bills = bills)));
    const out = prepareRestore(parseBackup(serializeBackup(company, [fy])), {
      userId: "u", takenNames: [], newId: () => "n",
    });
    expect(JSON.stringify(out)).not.toContain("a.jpg");
  });

  it("finds a free name", () => {
    expect(freeCompanyName("A", ["B"])).toBe("A");
    expect(freeCompanyName("A", ["a", "A (restored)"])).toBe("A (restored 2)");
  });
});

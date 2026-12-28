import { describe, expect, it } from "vitest";
import {
  ASSETS,
  NOTES,
  TDS_KINDS,
  between,
  byYear,
  countCash,
  depreciation,
  emiOf,
  emiRows,
  fdOf,
  gst,
  percents,
  rdOf,
  tapeText,
  tapeTotal,
  tds,
  tdsBook,
  thirdOf,
} from "@/core/calculators/sums";
import { interestFor } from "@/core/interest/interest";
import { evaluateAmount, isSum } from "@/core/voucher/keyboardEntry";

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

describe("percent in a sum", () => {
  it("adds to and takes from what stands before it, as on a calculator", () => {
    expect(evaluateAmount("1000+18%")).toBe(1180);
    expect(evaluateAmount("1,180 - 10%")).toBe(1062);
    expect(evaluateAmount("(1000+500)+10%")).toBe(1650);
    expect(evaluateAmount("1000+18%+50")).toBe(1230);
  });

  it("is a part of a number when multiplied", () => {
    expect(evaluateAmount("2000*18%")).toBe(360);
    expect(evaluateAmount("50%*2000")).toBe(1000);
    expect(evaluateAmount("100+10%*200")).toBe(120);
  });

  it("alone is not an amount", () => {
    for (const text of ["18%", "%", "5%%", "100+%", "(18%)"]) expect(evaluateAmount(text)).toBeNull();
    expect(isSum("1000+18%")).toBe(true);
  });
});

describe("GST", () => {
  it("adds half to the centre and half to the state", () => {
    expect(gst({ amount: 1000, rate: 18, inside: false, away: false })).toEqual({ taxable: 1000, cgst: 90, sgst: 90, igst: 0, tax: 180, total: 1180 });
  });

  it("takes it out of an amount that has it in it", () => {
    expect(gst({ amount: 1180, rate: 18, inside: true, away: false })).toEqual({ taxable: 1000, cgst: 90, sgst: 90, igst: 0, tax: 180, total: 1180 });
  });

  it("is one IGST from another state", () => {
    expect(gst({ amount: 1000, rate: 5, inside: false, away: true })).toEqual({ taxable: 1000, cgst: 0, sgst: 0, igst: 50, tax: 50, total: 1050 });
  });

  it("keeps CGST and SGST the same and the total as it is on the bill", () => {
    const bill = gst({ amount: 100, rate: 18, inside: true, away: false });
    expect(bill).toEqual({ taxable: 84.74, cgst: 7.63, sgst: 7.63, igst: 0, tax: 15.26, total: 100 });
    expect(gst({ amount: 999, rate: 5, inside: false, away: false })).toMatchObject({ cgst: 24.98, sgst: 24.98, total: 1048.96 });
    expect(gst({ amount: 100, rate: 18, inside: true, away: true })).toMatchObject({ taxable: 84.75, igst: 15.25, total: 100 });
  });
});

describe("interest between two days", () => {
  const loan = { amount: 100000, from: day(2026, 4, 1), to: day(2026, 10, 1), every: 0 } as const;

  it("counts the days, but not the day it is given back", () => {
    expect(interestFor({ ...loan, rate: 12, per: "year" })).toMatchObject({ days: 183, interest: 6016.44, total: 106016.44 });
  });

  it("has 30 days in every month for a rate on 100 a month", () => {
    expect(interestFor({ ...loan, rate: 2, per: "month" })).toMatchObject({ days: 180, interest: 12000, total: 112000 });
    expect(interestFor({ ...loan, to: day(2026, 4, 16), rate: 2, per: "month" }).interest).toBe(1000);
  });

  it("adds the interest to the loan every year, and counts the days that are left", () => {
    const long = interestFor({ amount: 100000, from: day(2024, 4, 1), to: day(2026, 12, 15), rate: 12, per: "year", every: 12 });
    expect(long.lines.map((line) => [line.on, line.interest])).toEqual([[100000, 12000], [112000, 13440], [125440, 10640.06]]);
    expect(long.total).toBe(136080.06);
  });

  it("adds it every three months, and by the month", () => {
    expect(interestFor({ ...loan, to: day(2027, 4, 1), rate: 12, per: "year", every: 3 }).interest).toBeCloseTo(12550.88, 1);
    expect(interestFor({ ...loan, to: day(2026, 6, 1), rate: 2, per: "month", every: 1 }).interest).toBe(4040);
  });

  it("goes by month ends: from the 31st to the last day of a shorter month", () => {
    const lines = interestFor({ amount: 1000, from: day(2026, 1, 31), to: day(2026, 4, 30), rate: 12, per: "year", every: 1 }).lines;
    expect(lines.map((line) => line.to)).toEqual([day(2026, 2, 28), day(2026, 3, 31), day(2026, 4, 30)]);
  });

  it("is nothing for days the wrong way round", () => {
    expect(interestFor({ ...loan, to: day(2026, 3, 1), rate: 12, per: "year" })).toMatchObject({ days: 0, interest: 0, total: 100000, lines: [] });
  });
});

describe("EMI", () => {
  it("is to the rupee, and even without interest", () => {
    expect(emiOf({ amount: 1000000, rate: 9, months: 60 })).toBe(20758);
    expect(emiOf({ amount: 2500000, rate: 8.5, months: 240 })).toBe(21696);
    expect(emiOf({ amount: 12000, rate: 0, months: 12 })).toBe(1000);
  });

  const rows = emiRows({ amount: 1000000, rate: 9, months: 60, first: day(2026, 5, 31) });

  it("pays the interest first and the loan with the rest", () => {
    expect(rows[0]).toMatchObject({ no: 1, date: day(2026, 5, 31), emi: 20758, interest: 7500, principal: 13258, left: 986742 });
    expect(rows[1].date).toEqual(day(2026, 6, 30));
    expect(rows[1].interest).toBe(7400.57);
  });

  it("ends at nothing: the last one takes what is left", () => {
    expect(rows).toHaveLength(60);
    expect(rows[59].left).toBe(0);
    expect(Math.round(rows.reduce((sum, row) => sum + row.principal, 0) * 100) / 100).toBe(1000000);
    expect(Math.abs(rows[59].emi - 20758)).toBeLessThan(60);
  });

  it("adds up by financial year, for the interest of each", () => {
    const years = byYear(rows);
    expect(years.map((year) => year.year)).toEqual(["2026-27", "2027-28", "2028-29", "2029-30", "2030-31", "2031-32"]);
    expect(years[0].count).toBe(11);
    expect(years[0].left).toBe(rows[10].left);
    expect(years[5].left).toBe(0);
    expect(years.reduce((sum, year) => sum + year.interest, 0)).toBeCloseTo(rows.reduce((sum, row) => sum + row.interest, 0), 2);
  });
});

describe("FD and RD", () => {
  it("adds a bank's interest every three months", () => {
    expect(fdOf({ amount: 100000, rate: 7, months: 12 })).toEqual({ paid: 100000, interest: 7185.9, total: 107185.9 });
    expect(fdOf({ amount: 50000, rate: 7.1, months: 60 }).total).toBe(71087.33);
  });

  it("gives the months after the last quarter simple interest", () => {
    expect(fdOf({ amount: 100000, rate: 7, months: 13 }).total).toBe(107811.15);
    expect(fdOf({ amount: 100000, rate: 6, months: 2 }).interest).toBe(1000);
  });

  it("gives each month's deposit its own time", () => {
    expect(rdOf({ amount: 5000, rate: 6.5, months: 12 })).toEqual({ paid: 60000, interest: 2143.23, total: 62143.23 });
    expect(rdOf({ amount: 2000, rate: 7, months: 24 }).total).toBe(51639.56);
  });
});

describe("TDS", () => {
  const kind = (id: string) => TDS_KINDS.find((one) => one.id === id)!;

  it("starts above the limit of one payment or of the year", () => {
    const work = kind("contractor");
    expect(tds({ kind: work, amount: 30000 })).toMatchObject({ due: false, tax: 0 });
    expect(tds({ kind: work, amount: 40000 })).toMatchObject({ due: true, on: 40000, rate: 1, tax: 400 });
    expect(tds({ kind: work, amount: 20000, before: 80000 })).toMatchObject({ due: false });
  });

  it("is also on what was paid before without it, once the year's limit is crossed", () => {
    const work = kind("contractor");
    expect(tds({ kind: work, amount: 20000, before: 90000 })).toMatchObject({ due: true, on: 110000, tax: 1100 });
    expect(tds({ kind: work, amount: 20000, before: 90000, cut: true })).toMatchObject({ due: true, on: 20000, tax: 200 });
    expect(tds({ kind: kind("professional"), amount: 60000 })).toMatchObject({ on: 60000, tax: 6000 });
  });

  it("goes by the month for rent, and only by what is above the limit for goods", () => {
    expect(tds({ kind: kind("rent"), amount: 50000, before: 200000 })).toMatchObject({ due: false });
    expect(tds({ kind: kind("rent"), amount: 60000 })).toMatchObject({ on: 60000, tax: 6000 });
    expect(tds({ kind: kind("goods"), amount: 1000000, before: 4500000 })).toMatchObject({ on: 500000, tax: 500 });
    expect(tds({ kind: kind("goods"), amount: 1000000, before: 6000000 })).toMatchObject({ on: 1000000, tax: 1000 });
  });

  it("counts a property from 50 lakh on, not only above it", () => {
    expect(tds({ kind: kind("property"), amount: 4999999 })).toMatchObject({ due: false });
    expect(tds({ kind: kind("property"), amount: 5000000 })).toMatchObject({ on: 5000000, tax: 50000 });
  });

  it("is 20% without a PAN, 5% for goods, and never less than the usual rate", () => {
    expect(tds({ kind: kind("professional"), amount: 100000, noPan: true })).toMatchObject({ rate: 20, tax: 20000 });
    expect(tds({ kind: kind("goods"), amount: 1000000, before: 5000000, noPan: true })).toMatchObject({ rate: 5, tax: 50000 });
    expect(tds({ kind: kind("professional"), amount: 100000, noPan: true, rate: 30 })).toMatchObject({ rate: 30 });
  });

  it("takes another rate, such as that of a certificate", () => {
    expect(tds({ kind: kind("professional"), amount: 100000, rate: 2.5 })).toMatchObject({ rate: 2.5, tax: 2500 });
  });

  it("names the section of every kind", () => {
    expect(new Set(TDS_KINDS.map((one) => one.id)).size).toBe(TDS_KINDS.length);
    TDS_KINDS.forEach((one) => expect([one.section, one.old].every(Boolean) && one.rate > 0).toBe(true));
  });
});

describe("the book TDS goes to", () => {
  const book = (name: string, group = "Duties & Taxes") => ({ id: name, name, group });

  it("is TDS payable when you hold it back, TDS receivable when it is taken from you", () => {
    const books = [book("Rent", "Expenses"), book("TDS Receivable", "Loans & Advances"), book("TDS Payable")];
    expect(tdsBook(books, "pay")).toBe("TDS Payable");
    expect(tdsBook(books, "get")).toBe("TDS Receivable");
  });

  it("goes by the group when the name does not say", () => {
    const books = [book("TDS 26-27", "Loans & Advances (Asset)"), book("TDS on contractors", "Current Liabilities")];
    expect(tdsBook(books, "get")).toBe("TDS 26-27");
    expect(tdsBook(books, "pay")).toBe("TDS on contractors");
  });

  it("is the only one there is, unless it is for the other side", () => {
    expect(tdsBook([book("TDS 26-27")], "pay")).toBe("TDS 26-27");
    expect(tdsBook([book("TDS 26-27")], "get")).toBe("TDS 26-27");
    expect(tdsBook([book("TDS Payable")], "get")).toBeUndefined();
    expect(tdsBook([book("TDS refund due", "Current Assets")], "pay")).toBeUndefined();
    expect(tdsBook([book("Rent", "Expenses")], "pay")).toBeUndefined();
  });
});

describe("depreciation", () => {
  it("is half in the first year for less than 180 days", () => {
    const car = depreciation({ cost: 800000, rate: 15, from: day(2026, 11, 15), years: 3, straight: false });
    expect(car.map((year) => [year.year, year.days, year.half, year.amount, year.close])).toEqual([
      ["2026-27", 137, true, 60000, 740000],
      ["2027-28", null, false, 111000, 629000],
      ["2028-29", null, false, 94350, 534650],
    ]);
  });

  it("is full from 180 days on", () => {
    expect(depreciation({ cost: 100000, rate: 40, from: day(2026, 10, 3), years: 1, straight: false })[0]).toMatchObject({ days: 180, half: false, amount: 40000 });
    expect(depreciation({ cost: 100000, rate: 40, from: day(2026, 10, 4), years: 1, straight: false })[0]).toMatchObject({ days: 179, half: true, amount: 20000 });
  });

  it("is the same each year on the cost, by days in the first, and stops at nothing", () => {
    const years = depreciation({ cost: 73000, rate: 40, from: day(2027, 3, 22), years: 5, straight: true });
    expect(years.map((year) => year.amount)).toEqual([800, 29200, 29200, 13800]);
    expect(years[3].close).toBe(0);
  });

  it("knows the rate of each kind of asset", () => {
    expect(ASSETS.map((asset) => asset.rate)).toEqual(expect.arrayContaining([5, 10, 15, 25, 30, 40]));
  });
});

describe("percent, price, days and cash", () => {
  it("answers every question two numbers can mean", () => {
    expect(percents(18, 5000)).toEqual({ of: 900, more: 5900, less: 4100, share: 0.36, change: 27677.78 });
    expect(percents(4000, 5000)).toMatchObject({ share: 80, change: 25 });
    expect(percents(5, 0)).toMatchObject({ share: null });
    expect(percents(0, 5)).toMatchObject({ change: null });
  });

  it("works out the third of cost, profit and price", () => {
    expect(thirdOf({ cost: 200, percent: 25, on: "cost" })).toEqual({ cost: 200, percent: 25, price: 250 });
    expect(thirdOf({ cost: 200, percent: 20, on: "price" })).toEqual({ cost: 200, percent: 20, price: 250 });
    expect(thirdOf({ cost: 200, price: 250, on: "cost" })).toMatchObject({ percent: 25 });
    expect(thirdOf({ cost: 200, price: 250, on: "price" })).toMatchObject({ percent: 20 });
    expect(thirdOf({ percent: 25, price: 250, on: "cost" })).toMatchObject({ cost: 200 });
    expect(thirdOf({ percent: 20, price: 250, on: "price" })).toMatchObject({ cost: 200 });
    expect(thirdOf({ cost: 200, percent: 100, on: "price" })).toBeNull();
    expect(thirdOf({ cost: 0, price: 250, on: "cost" })).toBeNull();
  });

  it("counts days, and whole months with the days that are left", () => {
    expect(between(day(2026, 12, 27), day(2027, 2, 10))).toEqual({ days: 45, months: 1, rest: 14 });
    expect(between(day(2026, 1, 31), day(2026, 2, 28))).toEqual({ days: 28, months: 1, rest: 0 });
    expect(between(day(2027, 2, 10), day(2026, 12, 27))).toEqual({ days: -45, months: 1, rest: 14 });
  });

  it("adds up the notes", () => {
    expect(NOTES).toEqual([500, 200, 100, 50, 20, 10, 5, 2, 1]);
    expect(countCash({ 500: 12, 200: 3, 10: 7, 1: 4 })).toBe(6674);
    expect(countCash({})).toBe(0);
  });

  it("keeps a tape with its total, to send as text", () => {
    const tape = [{ text: "1250*12", value: 15000 }, { text: "1,000 + GST 18%", value: 1180 }, { text: "-500.50", value: -500.5 }];
    expect(tapeTotal(tape)).toBe(15679.5);
    expect(tapeText(tape)).toBe("1250 × 12 = 15,000.00\n1,000 + GST 18% = 1,180.00\n-500.50\nTotal 15,679.50");
  });
});

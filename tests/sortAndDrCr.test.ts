import { describe, expect, it } from "vitest";
import { drCr, kindOfRecord, money } from "@/core/utils/drcr";
import { alphabetical, groupsThenBooks } from "@/core/utils/sortOrder";

describe("sort order", () => {
  it("is alphabetical ignoring case, with natural numbers", () => {
    const names = alphabetical([{ name: "bob 10" }, { name: "Bob 2" }, { name: "axis" }]).map((x) => x.name);
    expect(names).toEqual(["axis", "Bob 2", "bob 10"]);
  });

  it("puts groups first, then books", () => {
    const items = groupsThenBooks([
      { name: "Alpha", recordType: "account-book" },
      { name: "Zeta group", recordType: "group" },
      { name: "Beta group", recordType: "group" },
    ]).map((x) => x.name);
    expect(items).toEqual(["Beta group", "Zeta group", "Alpha"]);
  });

  it("does not change the list it was given", () => {
    const list = [{ name: "b" }, { name: "a" }];
    alphabetical(list);
    expect(list[0].name).toBe("b");
  });
});

describe("Indian Dr / Cr labels", () => {
  it("accounts: gain is Dr, ledgers: gain is Cr", () => {
    expect(drCr(10, "account")).toBe("Dr");
    expect(drCr(-10, "account")).toBe("Cr");
    expect(drCr(10, "ledger")).toBe("Cr");
    expect(drCr(-10, "ledger")).toBe("Dr");
    expect(drCr(0, "account")).toBe("Dr");
    expect(drCr(-6e-16, "account")).toBe("Dr");
    expect(drCr(-0.01, "account")).toBe("Cr");
  });

  it("money adds the side after the amount", () => {
    expect(money(1500, "account")).toMatch(/1,500\.00 Dr$/);
    expect(money(-1500, "ledger")).toMatch(/Dr$/);
  });

  it("only account-book records are accounts", () => {
    expect(kindOfRecord("account-book")).toBe("account");
    expect(kindOfRecord("ledger-book")).toBe("ledger");
    expect(kindOfRecord(undefined)).toBe("ledger");
  });
});

import { describe, expect, it } from "vitest";
import { isAppPath, readPlace } from "@/core/navigation/place";

describe("which page an address means", () => {
  it("knows every page of a year", () => {
    const sections = ["statements", "accounts", "transfers", "ledgers", "groups", "transactions", "monthly", "check", "calculators"];
    const paths = ["", "/accounts", "/accounts/transfers", "/ledgers", "/groups", "/transactions", "/monthly", "/check", "/calculators"];
    expect(paths.map((path) => readPlace("/company/y1" + path))).toEqual(sections.map((section) => ({ page: "year", yearId: "y1", section })));
  });

  it("knows a book, its kind and its year", () => {
    expect(readPlace("/company/y1/account/a-1")).toEqual({ page: "book", yearId: "y1", kind: "account", bookId: "a-1" });
    expect(readPlace("/company/y1/ledger/l-1/")).toEqual({ page: "book", yearId: "y1", kind: "ledger", bookId: "l-1" });
  });

  it("knows the companies page and the help page", () => {
    expect(readPlace("/")).toEqual({ page: "companies" });
    expect(readPlace("/docs")).toEqual({ page: "docs" });
  });

  it("reads a name that the browser wrote in codes", () => {
    expect(readPlace("/company/" + encodeURIComponent("आशा_2026_27"))).toMatchObject({ yearId: "आशा_2026_27" });
    expect(readPlace("/company/100%_foods_2026_27")).toMatchObject({ yearId: "100%_foods_2026_27" });
  });

  it("says when there is no such page", () => {
    ["/company", "/company/y1/nothing", "/company/y1/account", "/company/y1/accounts/other", "/elsewhere"].forEach((path) =>
      expect(readPlace(path)).toEqual({ page: "unknown" })
    );
    expect(isAppPath("/company/y1")).toBe(true);
    expect(isAppPath("/share")).toBe(false);
  });
});

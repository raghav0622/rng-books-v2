import { describe, expect, it } from "vitest";
import { parseBookNames } from "@/core/book/manyBooks";

describe("names for many books", () => {
  it("takes one per line, tidies spaces, leaves out repeats and existing books", () => {
    const { names, skipped } = parseBookNames("  Sharma  Traders \n\nGupta & Sons\nsharma traders\nRent", ["rent"]);
    expect(names).toEqual(["Sharma Traders", "Gupta & Sons"]);
    expect(skipped).toEqual([
      { name: "sharma traders", why: "twice" },
      { name: "Rent", why: "exists" },
    ]);
  });

  it("keeps commas in a name and splits Excel cells", () => {
    expect(parseBookNames("Sharma Traders, Jaipur\tB\r\nC", []).names).toEqual(["Sharma Traders, Jaipur", "B", "C"]);
  });
});

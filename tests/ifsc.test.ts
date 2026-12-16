import { describe, expect, it } from "vitest";
import { ifscInput } from "../core/account/_schema";
import { ifscHint, ifscLabel, parseIfsc } from "../core/utils/ifsc";

describe("IFSC", () => {
  it("reads bank and branch from the code", () => {
    expect(parseIfsc("hdfc 0001234")).toMatchObject({ code: "HDFC0001234", valid: true, bank: "HDFC Bank", kind: "Private sector", branchCode: "001234" });
    expect(ifscLabel("SBIN0005943")).toBe("SBIN0005943 · State Bank of India");
  });
  it("keeps unknown banks but marks bad codes", () => {
    expect(parseIfsc("ABCD0XYZ123")).toMatchObject({ valid: true, bank: undefined });
    expect(parseIfsc("SBIN1234567")?.valid).toBe(false);
    expect(ifscHint("SBIN")).toContain("State Bank of India");
  });
  it("form field upper-cases, allows empty, rejects bad codes", () => {
    expect(ifscInput.parse(" barb0vjsurx ")).toBe("BARB0VJSURX");
    expect(ifscInput.parse("")).toBeUndefined();
    expect(ifscInput.safeParse("BARB12").success).toBe(false);
  });
});

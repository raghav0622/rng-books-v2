import { describe, expect, it } from "vitest";
import {
  buildCapitalVoucher,
  signedFromSpecial,
  specialPartsFromSigned,
} from "@/core/voucher/capital-pure";

describe("capital-pure", () => {
  it("maps CR/DR lines to signed amounts", () => {
    expect(signedFromSpecial("CR", 500)).toBe(500);
    expect(signedFromSpecial("DR", 500)).toBe(-500);
  });

  it("splits signed capital into voucher type and amount", () => {
    expect(specialPartsFromSigned(1200)).toEqual({ type: "CR", amount: 1200 });
    expect(specialPartsFromSigned(-75)).toEqual({ type: "DR", amount: 75 });
  });

  it("buildCapitalVoucher uses positive signed as CR opening", () => {
    const voucher = buildCapitalVoucher({
      category: "open",
      signedAmount: 1000,
      date: new Date(2024, 3, 1),
      particular: "Opening capital",
    });
    expect(voucher.type).toBe("CR");
    expect(voucher.amount).toBe(1000);
    expect(voucher.transacionCategory).toBe("open");
    expect(voucher.primaryBookType).toBe("capital");
  });
});
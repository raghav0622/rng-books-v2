import { describe, expect, it } from "vitest";
import { shortSum } from "../core/utils/shortSum";

describe("shortSum: a sum where there is little room", () => {
  it("writes thousands, lakhs and crores with three figures at the most", () => {
    expect(shortSum(5000)).toBe("5K");
    expect(shortSum(72107)).toBe("72.1K");
    expect(shortSum(150000)).toBe("1.5L");
    expect(shortSum(107275)).toBe("1.07L");
    expect(shortSum(1234567)).toBe("12.3L");
    expect(shortSum(12345678)).toBe("1.23Cr");
    expect(shortSum(1234567890)).toBe("123Cr");
  });

  it("leaves small sums as they are, in whole rupees", () => {
    expect(shortSum(0)).toBe("0");
    expect(shortSum(0.4)).toBe("0");
    expect(shortSum(950.4)).toBe("950");
  });

  it("goes over to the next name when it rounds up to it", () => {
    expect(shortSum(999.6)).toBe("1K");
    expect(shortSum(99960)).toBe("1L");
    expect(shortSum(9999999)).toBe("1Cr");
  });

  it("says nothing of the side", () => expect(shortSum(-150000)).toBe("1.5L"));

  it("sets commas in very large ones", () => expect(shortSum(123456789000)).toBe("12,300Cr"));
});

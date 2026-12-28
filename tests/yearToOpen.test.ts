import { describe, expect, it } from "vitest";
import { yearToOpen } from "@/core/company/lastYear";

const year = (id: string, ends: number, locked = false) => ({
  id,
  name: id,
  companyId: "",
  fyStart: new Date(ends - 1, 3, 1),
  fyEnd: new Date(ends, 2, 31),
  locked,
});
const own = { id: "own", fy: [year("own-26", 2026, true), year("own-28", 2028), year("own-27", 2027)] };
const huf = { id: "huf", fy: [year("huf-27", 2027)] };
const shut = { id: "shut", fy: [year("shut-26", 2026, true)] };

describe("the year a new entry goes in, when no year is on the screen", () => {
  it("is the one used last", () => {
    expect(yearToOpen([own, huf], "huf-27", true)).toBe("huf-27");
    expect(yearToOpen([own, huf], "own-27", true)).toBe("own-27");
  });

  it("is the newest open year of the same company when the last one is closed", () => {
    expect(yearToOpen([huf, own], "own-26", true)).toBe("own-28");
  });

  it("is the only open year on a new device, and is asked for when there are more", () => {
    expect(yearToOpen([shut, huf], null, true)).toBe("huf-27");
    expect(yearToOpen([shut, huf], "shut-26", true)).toBe("huf-27");
    expect(yearToOpen([own, huf], null, true)).toBeUndefined();
    expect(yearToOpen([shut], "shut-26", true)).toBeUndefined();
  });

  it("may be a closed year for looking at its entries", () => {
    expect(yearToOpen([own, huf], "own-26", false)).toBe("own-26");
  });
});

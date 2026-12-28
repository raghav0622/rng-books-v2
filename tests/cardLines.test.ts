import { describe, expect, it } from "vitest";
import { cardLines, fitIn } from "@/core/group/cardLines";

describe("small cards in lines", () => {
  it("leaves none alone in the last line", () => {
    // One after the other they would stand three and one.
    expect(cardLines([100, 100, 100, 100], 320, 10)).toEqual([2, 2]);
    expect(cardLines([60, 60, 60, 60, 60, 60, 60], 230, 5)).toEqual([3, 2, 2]);
  });

  it("needs no more lines than they would have one after the other", () => {
    const widths = [120, 80, 150, 60, 90, 200, 70, 110, 95, 130, 75];
    const oneAfterTheOther = (room: number) => widths.reduce((lines, own) => (lines.used + own > room ? { count: lines.count + 1, used: own } : { count: lines.count, used: lines.used + own }), { count: 1, used: 0 }).count;
    for (const room of [200, 260, 330, 480, 700]) {
      const lines = cardLines(widths, room, 0);
      expect(lines.length).toBe(oneAfterTheOther(room));
      expect(lines.reduce((sum, count) => sum + count, 0)).toBe(widths.length);
    }
  });

  it("gives one that is wider than the room a line of its own", () => {
    expect(cardLines([500, 50, 50], 300, 5)).toEqual([1, 2]);
    expect(cardLines([], 300, 5)).toEqual([]);
  });

  it("knows how many the first lines hold", () => {
    expect(fitIn([100, 100, 100, 100, 100], 210, 10, 1)).toBe(2);
    expect(fitIn([100, 100, 100, 100, 100], 210, 10, 2)).toBe(4);
    expect(fitIn([100, 100, 100, 100, 100], 210, 10, 9)).toBe(5);
    expect(fitIn([500, 50, 50], 300, 5, 1)).toBe(1);
  });
});

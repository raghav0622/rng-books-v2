import { describe, expect, it } from "vitest";
import { evenLines } from "@/core/company/evenLines";

const counts = (many: number, most: number) => evenLines(Array.from({ length: many }, (_, index) => index), most).map((line) => line.length);

describe("companies beside each other", () => {
  it("fills every line, none has two fewer than another", () => {
    expect(counts(1, 3)).toEqual([1]);
    expect(counts(3, 3)).toEqual([3]);
    expect(counts(4, 3)).toEqual([2, 2]);
    expect(counts(7, 3)).toEqual([3, 2, 2]);
    expect(counts(5, 1)).toEqual([1, 1, 1, 1, 1]);
    for (let many = 1; many < 30; many += 1) {
      for (let most = 1; most < 6; most += 1) {
        const lines = counts(many, most);
        expect(lines.reduce((sum, line) => sum + line, 0)).toBe(many);
        expect(Math.max(...lines)).toBeLessThanOrEqual(most);
        expect(Math.max(...lines) - Math.min(...lines)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("keeps their order", () => {
    expect(evenLines(["a", "b", "c", "d", "e"], 3)).toEqual([["a", "b", "c"], ["d", "e"]]);
    expect(evenLines([], 3)).toEqual([]);
  });

  it("does with one line where the width is not known yet", () => {
    expect(evenLines(["a", "b"], 0)).toEqual([["a"], ["b"]]);
  });
});

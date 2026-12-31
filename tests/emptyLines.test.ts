import { describe, expect, it } from "vitest";
import { addLines, withEmptyLines } from "@/core/utils/emptyLines";

const used = (line: string) => line !== "";
const make = () => "";
const room = (lines: string[], least: number) => withEmptyLines(lines, least, used, make);

describe("empty lines of a form for many", () => {
  it("begins with so many", () => {
    expect(room([], 8)).toHaveLength(8);
  });

  it("always has some below the last one used, long before they run out", () => {
    const five = ["a", "b", "c", "d", "e", "", "", ""];
    expect(room(five, 8)).toHaveLength(9);
    expect(room(Array.from({ length: 200 }, () => "a"), 8)).toHaveLength(204);
    expect(room(["a"], 1)).toEqual(["a", ""]);
  });

  it("leaves the list alone while there is room", () => {
    const lines = ["a", "", "", "", "", "", "", ""];
    expect(room(lines, 8)).toBe(lines);
  });

  it("adds more when asked", () => {
    expect(addLines(["a"], 10, make)).toHaveLength(11);
  });
});

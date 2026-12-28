import { describe, expect, it } from "vitest";
import { stepTo } from "@/core/keyboard/rowSteps";

/** Cards of one width in lines, `columns` beside each other. */
const cards = (count: number, columns: number) => Array.from({ length: count }, (_, index) => ({ left: (index % columns) * 100, right: (index % columns) * 100 + 96, top: Math.floor(index / columns) * 50 }));

describe("the arrow keys on entries", () => {
  it("go from line to line in a list", () => {
    const list = cards(4, 1);
    expect(stepTo(list, 1, "ArrowDown")).toBe(2);
    expect(stepTo(list, 1, "ArrowUp")).toBe(0);
    expect(stepTo(list, 0, "ArrowUp")).toBe(0);
    expect(stepTo(list, 3, "ArrowDown")).toBe(3);
  });

  it("leave left and right alone where nothing stands beside it", () => {
    expect(stepTo(cards(4, 1), 1, "ArrowRight")).toBeNull();
    expect(stepTo(cards(4, 1), 1, "ArrowLeft")).toBeNull();
  });

  it("go to the card above and below, not to the next one", () => {
    const grid = cards(11, 4);
    expect(stepTo(grid, 1, "ArrowDown")).toBe(5);
    expect(stepTo(grid, 5, "ArrowUp")).toBe(1);
    expect(stepTo(grid, 2, "ArrowUp")).toBe(2);
  });

  it("go left and right, and on into the next line", () => {
    const grid = cards(11, 4);
    expect(stepTo(grid, 1, "ArrowRight")).toBe(2);
    expect(stepTo(grid, 3, "ArrowRight")).toBe(4);
    expect(stepTo(grid, 4, "ArrowLeft")).toBe(3);
    expect(stepTo(grid, 0, "ArrowLeft")).toBe(0);
    expect(stepTo(grid, 10, "ArrowRight")).toBe(10);
  });

  it("find the nearest in a shorter line of wider cards", () => {
    const grid = [...cards(4, 4), { left: 0, right: 196, top: 50 }, { left: 200, right: 396, top: 50 }];
    expect(stepTo(grid, 0, "ArrowDown")).toBe(4);
    expect(stepTo(grid, 1, "ArrowDown")).toBe(4);
    expect(stepTo(grid, 3, "ArrowDown")).toBe(5);
    expect(stepTo(grid, 5, "ArrowUp")).toBe(2);
  });
});

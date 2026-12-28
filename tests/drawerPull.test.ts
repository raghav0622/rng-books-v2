import { describe, expect, it } from "vitest";
import { Pull, scrollsFirst } from "@/core/theme/pull";

/** A finger put down at 100, 100 on a drawer 600 px high, at the time 0. */
const pull = (...moves: [x: number, y: number, time: number][]) => {
  const finger = new Pull(100, 100, 0, 600);
  const way = moves.map(([x, y, time]) => finger.move(x, y, time));
  return { way, closes: finger.closes() };
};

describe("pulling a drawer down", () => {
  it("follows the finger down, and never goes above its place", () => {
    expect(pull([101, 120, 50], [102, 180, 100], [100, 90, 200]).way).toEqual([20, 80, 0]);
  });

  it("is not a pull when the finger first goes up or to the side", () => {
    expect(pull([100, 80, 50], [100, 300, 100])).toEqual({ way: [null, null], closes: false });
    expect(pull([140, 110, 50], [140, 400, 100])).toEqual({ way: [null, null], closes: false });
  });

  it("closes when it is let go far down, however slowly", () => {
    expect(pull([100, 200, 1000], [100, 310, 3000]).closes).toBe(true);
  });

  it("goes back up after a short and slow pull", () => {
    expect(pull([100, 130, 300], [100, 180, 1000]).closes).toBe(false);
  });

  it("closes after a short flick", () => {
    expect(pull([100, 120, 20], [100, 170, 60]).closes).toBe(true);
  });

  it("stays when the finger brings it back up before letting go", () => {
    expect(pull([100, 300, 300], [100, 420, 600], [100, 330, 660]).closes).toBe(false);
  });

  it("stays after a touch that did not move", () => {
    expect(pull().closes).toBe(false);
  });

  it("leaves a tap alone that moves a little, as fingers do", () => {
    expect(pull([101, 102, 10], [100, 104, 14])).toEqual({ way: [undefined, undefined], closes: false });
  });

  it("knows where the finger goes once it has left its place", () => {
    expect(pull([100, 99, 10], [100, 103, 30], [101, 130, 60]).way).toEqual([undefined, undefined, 30]);
    expect(pull([100, 102, 10], [130, 106, 30]).way).toEqual([undefined, null]);
  });
});

describe("a window with something typed in it", () => {
  const held = (...moves: [x: number, y: number, time: number][]) => {
    const finger = new Pull(100, 100, 0, 600, true);
    const way = moves.map(([x, y, time]) => finger.move(x, y, time));
    return { way, closes: finger.closes() };
  };

  it("gives way only a little, so that one feels it holds on", () => {
    expect(held([100, 140, 50], [100, 300, 400]).way).toEqual([10, 50]);
  });

  it("still knows that the finger wanted to close it", () => {
    expect(held([100, 200, 1000], [100, 310, 3000]).closes).toBe(true);
    expect(held([100, 130, 300], [100, 180, 1000]).closes).toBe(false);
  });
});

describe("what a finger in the middle of a drawer moves", () => {
  /** Parts inside each other, the drawer first; the finger is on the last one. */
  const inside = (...scrolled: [top: number, left: number][]) => {
    const parts = scrolled.map(([scrollTop, scrollLeft]) => ({ scrollTop, scrollLeft, parentElement: null as null | object }));
    parts.forEach((part, i) => (part.parentElement = parts[i - 1] ?? { scrollTop: 900, scrollLeft: 900, parentElement: null }));
    return [parts[parts.length - 1], parts[0]] as unknown as [Parameters<typeof scrollsFirst>[0], Parameters<typeof scrollsFirst>[1]];
  };

  it("is the drawer, once everything in it stands at its top", () => {
    expect(scrollsFirst(...inside([0, 0], [0, 0], [0, 0]), false)).toBe(false);
  });

  it("is the list that was scrolled down, first", () => {
    expect(scrollsFirst(...inside([0, 0], [240, 0], [0, 0]), false)).toBe(true);
    expect(scrollsFirst(...inside([240, 0], [0, 0]), false)).toBe(true);
  });

  it("has nothing to do with a row that was pushed sideways, unless the drawer goes that way", () => {
    expect(scrollsFirst(...inside([0, 0], [0, 80], [0, 0]), false)).toBe(false);
    expect(scrollsFirst(...inside([0, 0], [0, 80], [0, 0]), true)).toBe(true);
    expect(scrollsFirst(...inside([0, 0], [240, 0], [0, 0]), true)).toBe(false);
  });
});

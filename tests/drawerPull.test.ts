import { describe, expect, it } from "vitest";
import { Pull } from "@/core/theme/pull";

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
});

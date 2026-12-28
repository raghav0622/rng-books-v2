import { describe, expect, it } from "vitest";
import { type Load, blockHeight, figureWidth, textWidth } from "@/core/group/measure";
import { type HeightAt, packLines, shareWidth } from "@/core/group/pack";

/** Something that needs this much surface in whole rows of 40, and is never narrower than `least`. */
const area = (size: number, least = 60): HeightAt => (width) => (width < least ? Infinity : Math.ceil(size / width / 40) * 40);
const heightOf = (lines: ReturnType<typeof packLines>, gap = 6) => lines.reduce((sum, line) => sum + line.height + gap, -gap);

describe("blocks in lines", () => {
  const blocks = [area(9000), area(4000), area(20000), area(6000), area(3000), area(12000)];

  it("keeps them in their order and fills every line", () => {
    const lines = packLines(blocks, 374, 6);
    expect(lines.map((line) => line.from)).toEqual(lines.map((_, at) => lines.slice(0, at).reduce((sum, line) => sum + line.widths.length, 0)));
    expect(lines.reduce((sum, line) => sum + line.widths.length, 0)).toBe(blocks.length);
    lines.forEach((line) => expect(line.widths.reduce((sum, width) => sum + width, 0) + 6 * (line.widths.length - 1)).toBe(374));
  });

  it("gives the block with more in it more of the line", () => {
    const [line] = packLines([area(24000), area(8000)], 406, 6);
    expect(line.widths).toHaveLength(2);
    expect(line.widths[0] / line.widths[1]).toBeGreaterThan(2);
    expect(line.widths[0] / line.widths[1]).toBeLessThan(4);
  });

  it("does not leave one half empty for the sake of another that cannot get lower", () => {
    // The second is as low as it gets: the first needs no more than its height.
    const [line] = packLines([area(24000), (width) => (width < 80 ? Infinity : 120)], 406, 6);
    expect(line.height).toBe(120);
    expect(line.widths[0]).toBeLessThan(300);
  });

  it("makes none narrower than it can be read", () => {
    expect(packLines([area(4000, 200), area(4000, 200)], 374, 6).map((line) => line.widths)).toEqual([[374], [374]]);
    packLines(blocks.map((_, at) => area(5000 + at, 110 + at)), 374, 6).forEach((line) => line.widths.forEach((width, at) => expect(width).toBeGreaterThanOrEqual(110 + line.from + at)));
  });

  it("shows one that is too wide for the page all the same, by itself", () => {
    expect(packLines([area(100, 500), area(4000)], 300, 6).map((line) => line.widths)).toEqual([[300], [300]]);
    expect(packLines([], 300, 6)).toEqual([]);
  });

  it("gives a small block a line of its own rather than let it stand nearly empty beside a long one", () => {
    const long: HeightAt = (width) => (width < 480 ? 340 : width < 600 ? 290 : 250);
    const small: HeightAt = (width) => (width < 90 ? Infinity : 70);
    expect(packLines([long, small], 600, 6).map((line) => line.widths)).toEqual([[600], [600]]);
    expect(packLines([small, small, small], 600, 6)).toHaveLength(1);
  });

  it("is about as low as it can be", () => {
    const width = 240;
    const step = 20;
    const splits = (count: number): number[][] => (count ? Array.from({ length: count }, (_, at) => at + 1).flatMap((first) => splits(count - first).map((rest) => [first, ...rest])) : [[]]);
    const best = (line: HeightAt[], room: number): number => (line.length === 1 ? line[0](room) : Math.min(...Array.from({ length: Math.floor(room / step) - 1 }, (_, at) => (at + 1) * step).map((own) => Math.max(line[0](own), best(line.slice(1), room - own)))));
    let seed = 7;
    const chance = (below: number) => (seed = (seed * 16807) % 2147483647) % below;
    for (let round = 0; round < 40; round++) {
      const some = Array.from({ length: 5 }, () => area(1000 + chance(20000), 20 + chance(100)));
      const lowest = Math.min(...splits(5).map((sizes) => { let from = 0; return sizes.reduce((sum, size) => sum + best(some.slice(from, (from += size)), width), 0); }));
      const height = heightOf(packLines(some, width, 0, step), 0);
      expect(height).toBeGreaterThanOrEqual(lowest);
      expect(height).toBeLessThanOrEqual(lowest * 1.2);
    }
  });
});

describe("two walls beside each other", () => {
  it("share the width so that both end at about the same height", () => {
    const small = [area(8000), area(8000)];
    const big = [area(30000), area(30000), area(20000)];
    expect(shareWidth(small, small, 1000, 6)).toBe(0.5);
    const share = shareWidth(small, big, 1000, 6);
    expect(share).toBeLessThan(0.4);
    expect(shareWidth(big, small, 1000, 6)).toBeGreaterThan(0.6);
    const [left, right] = [heightOf(packLines(small, 1000 * share, 6)), heightOf(packLines(big, 1000 * (1 - share), 6))];
    expect(Math.max(left, right)).toBeLessThanOrEqual(heightOf(packLines(big, 500, 6)));
  });

  it("leave neither too narrow", () => {
    expect(shareWidth([], [area(90000)], 1000, 6)).toBeGreaterThanOrEqual(0.25);
    expect(shareWidth([area(90000)], [], 1000, 6)).toBeLessThanOrEqual(0.75);
  });
});

describe("how much room a group needs", () => {
  const books = (count: number): Load["cards"] => Array.from({ length: count }, () => ({ name: "Cash", value: 12345 }));

  it("knows the width of words and amounts in the app's letters", () => {
    expect(textWidth("HDFC Current A/c", 13)).toBeCloseTo(97, 0);
    expect(textWidth("मिठाई", 13)).toBeGreaterThan(20);
    expect(figureWidth(727342, 14, "Dr")).toBeCloseTo(73.5, 0);
    expect(figureWidth(-727342, 14)).toBeCloseTo(62, 0);
  });

  it("puts the total beside the name where both fit, else below it", () => {
    const at = blockHeight({ name: "Bank Accounts", value: 457347.95, cards: [] }, true);
    expect(at(150) - at(260)).toBeCloseTo(13.5 * 1.2, 1);
  });

  it("puts the books beside each other as long as their words fit", () => {
    const at = blockHeight({ name: "Banks", value: 1, cards: books(4) }, true);
    expect(at(374)).toBeLessThan(at(170));
    expect(at(170)).toBeLessThan(at(100));
  });

  it("is never too narrow for an amount or a long word", () => {
    expect(blockHeight({ name: "Banks", value: 1, cards: [{ name: "A", value: 99999999.99 }] }, true)(80)).toBe(Infinity);
    expect(blockHeight({ name: "Reimbursements", value: 1, cards: [] }, true)(90)).toBe(Infinity);
    expect(blockHeight({ name: "Reimbursements", value: 1, cards: [] }, true)(130)).toBeLessThan(80);
  });

  it("puts groups inside a group beside each other too", () => {
    const inside = ["Office", "Staff", "Vehicle"].map((name) => ({ name, value: 1, cards: books(3) }));
    const at = blockHeight({ name: "Expenses", value: 1, parts: [...inside, { cards: books(2) }] }, false);
    expect(at(1100)).toBeLessThan(at(400) * 0.6);
    expect(at(1100)).toBeGreaterThan(blockHeight(inside[0], false)(400));
  });
});

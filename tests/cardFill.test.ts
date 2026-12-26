import { describe, expect, it } from "vitest";
import { Card, fillCards } from "@/core/report-pdf/cardFill";
import type { Row } from "@/core/report-pdf/pageFill";

type Drawn = string | null | { over?: string; left: string[]; right: string[] };
const row = (node: Drawn, h = 10): Row<Drawn> => ({ h, node });
/** A head with so many entries, each 10 high as the head itself. */
const card = (name: string, count: number): Card<Drawn> => ({
  title: row(name),
  again: row(name + " continued"),
  rows: Array.from({ length: count }, (_, i) => row(`${name}-${i + 1}`)),
});
const names = (rows: Row<Drawn>[]) => rows.map((r) => r.node).filter(Boolean) as string[];
const fill = (cards: Card<Drawn>[], first = 299, page = 300) =>
  fillCards({ title: row("Cr side"), onTop: row("Accounts · Cr side"), again: row("Cr side (continued)"), cards, foot: row("Total") }, first, page, {
    beside: (left, right) => ({ left: names(left), right: names(right) }),
    wide: (title, left, right) => ({ over: title.node as string, left: names(left), right: names(right) }),
  });
const drawn = (region: { rows: Row<Drawn>[] }) => region.rows.map((r) => r.node).filter(Boolean) as Exclude<Drawn, null>[];
/** Everything on the pages in reading order. */
const flat = (regions: { rows: Row<Drawn>[] }[]) =>
  regions.flatMap(drawn).flatMap((node) => (typeof node === "string" ? [node] : [...(node.over ? [node.over] : []), ...node.left, ...node.right]));

describe("heads with their entries in two columns", () => {
  it("goes down the left column and then down the right", () => {
    const [page] = fill([card("a", 2), card("b", 1), card("c", 2), card("d", 1)]);
    expect(drawn(page)).toEqual(["Cr side", { left: ["a", "a-1", "a-2", "b", "b-1"], right: ["c", "c-1", "c-2", "d", "d-1"] }, "Total"]);
  });

  it("gives a line to the balances, and the whole width to a long head", () => {
    const [page] = fill([card("Opening", 0), card("Fees", 13), card("Closing", 0)]);
    const [, opening, fees, closing] = drawn(page) as { over: string; left: string[]; right: string[] }[];
    expect([opening.over, fees.over, closing.over]).toEqual(["Opening", "Fees", "Closing"]);
    expect([fees.left.length, fees.right.length, fees.right[0]]).toEqual([7, 6, "Fees-8"]);
    // Heights such as 13.8 do not add up exactly: the left column still gets the odd one.
    const odd: Card<Drawn> = { ...card("To IOB", 0), rows: Array.from({ length: 41 }, (_, i) => row("e" + i, 13.8)) };
    const [, iob] = drawn(fill([odd], 700, 779)[0]) as { left: string[]; right: string[] }[];
    expect([iob.left.length, iob.right.length]).toEqual([21, 20]);
  });

  it("never cuts a head that fits on a page, loses an entry or fills past the end", () => {
    for (let seed = 1; seed < 40; seed += 1) {
      const sizes = Array.from({ length: (seed * 7) % 30 + 1 }, (_, i) => ((seed * 13 + i * i * 7 + i * seed) % (i % 5 ? 9 : 40)) + 1);
      const cards = [card("Opening", 0), ...sizes.map((size, i) => card(`h${i}`, size)), card("Closing", 0)];
      const pages = fill(cards, 120, 300);
      pages.forEach((page, i) => expect(page.used).toBeLessThanOrEqual(i ? 300 : 120));
      const all = flat(pages);
      expect(all.filter((t) => t.endsWith("continued"))).toEqual([]);
      sizes.forEach((size, i) => {
        const at = all.indexOf(`h${i}`);
        expect(all.slice(at + 1, at + 1 + size)).toEqual(cards[i + 1].rows.map((r) => r.node));
      });
      expect(all).toHaveLength(sizes.reduce((sum, size) => sum + size + 1, 0) + 3 + pages.filter((p) => p.rows.length).length);
      expect(all.slice(0, 2)).toEqual(["Cr side", "Opening"]);
      expect(all.slice(-2)).toEqual(["Closing", "Total"]);
    }
  });

  it("carries a head taller than a page on, and names it again", () => {
    const pages = fill([card("Home", 130), card("Closing", 0)], 200, 300);
    expect(pages.map((p) => drawn(p).map((node) => (typeof node === "string" ? node : node.over)))).toEqual([
      ["Cr side", "Home"],
      ["Cr side (continued)", "Home continued"],
      ["Cr side (continued)", "Home continued", "Closing", "Total"],
    ]);
    expect(flat(pages).filter((t) => t.startsWith("Home-"))).toEqual(Array.from({ length: 130 }, (_, i) => `Home-${i + 1}`));
  });

  it("puts a later head where a tall one leaves half a page empty", () => {
    // "Shadi" is too tall for the room under "Car" and "Food"; "Tea" is not.
    const pages = fill([card("Car", 5), card("Food", 5), card("Shadi", 46), card("Tea", 14), card("Closing", 0)]);
    const all = flat(pages);
    expect(all.indexOf("Tea")).toBeLessThan(all.indexOf("Shadi"));
    expect(all[1]).toBe("Car");
    expect(pages).toHaveLength(2);
    // With little room left the order stays.
    const kept = flat(fill([card("Car", 18), card("Food", 18), card("Shadi", 46), card("Tea", 2), card("Closing", 0)]));
    expect(kept.indexOf("Shadi")).toBeLessThan(kept.indexOf("Tea"));
  });

  it("leaves a page alone on which nothing fits any more, and says on the next what it is", () => {
    const [rest, next] = fill([card("a", 4), card("b", 4)], 45);
    expect(rest.rows).toEqual([]);
    expect(drawn(next)[0]).toBe("Accounts · Cr side");
    expect(drawn(fill([card("a", 4)], 300)[0])[0]).toBe("Accounts · Cr side");
  });
});

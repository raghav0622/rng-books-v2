import { describe, expect, it } from "vitest";
import { GAP, Region, Row, Section, fillColumns, fillRegions } from "@/core/report-pdf/pageFill";

const row = (node: string, h = 10, head?: Row<string>): Row<string> => ({ h, node, head });
const table = (name: string, count: number, keep = false): Section<string> => {
  const head = row(name + "-head");
  return {
    title: row(name),
    again: row(name + "-again"),
    rows: Array.from({ length: count }, (_, i) => row(`${name}${i}`, 10, head)),
    foot: row(name + "-total"),
    keep,
  };
};
const text = (region: Region<string>) => region.rows.map((r) => r.node).filter(Boolean);

describe("filling pages", () => {
  it("never cuts a table that fits on a page, and fills the room left with a later one", () => {
    // a: 90, b: 130, c: 70 on pages of 200.
    const pages = fillRegions([table("a", 6, true), table("b", 10, true), table("c", 4, true)], () => 200, { fillGaps: true });
    expect(pages.map((p) => text(p)[0])).toEqual(["a", "b"]);
    expect(text(pages[0])).toContain("c-total");
    expect(pages[0].used).toBe(90 + GAP + 70);
  });

  it("carries a long book on with its headings, and keeps rows with the total", () => {
    const pages = fillRegions([table("x", 18)], () => 200);
    expect(text(pages[1]).slice(0, 2)).toEqual(["x-again", "x-head"]);
    expect(text(pages[1]).slice(-3)).toEqual(["x16", "x17", "x-total"]);
    const every = pages.flatMap(text).filter((t) => /x\d/.test(t!));
    expect(every).toHaveLength(18);
  });

  it("never fills past the end, loses a row or runs forever", () => {
    for (let n = 1; n < 60; n += 1) {
      const sections = [table("p", n), table("q", (n * 7) % 23 || 1, true), table("r", (n * 5) % 31 || 1)];
      const pages = fillColumns(sections, 130, 300);
      const regions = pages.flatMap((p) => p.columns);
      regions.forEach((r, i) => expect(r.used).toBeLessThanOrEqual(i < 2 ? 130 : 300));
      expect(regions.flatMap(text).filter((t) => /^[pqr]\d/.test(t!))).toHaveLength(sections.reduce((s, x) => s + x.rows.length, 0));
    }
  });

  it("comes to an end where a heading and its total are higher than the column", () => {
    const book: Section<string> = { ...table("m", 5), title: row("m", 40), again: row("m-again", 40), foot: row("m-total", 30) };
    let asked = 0;
    const regions = fillRegions([book], () => {
      asked += 1;
      if (asked > 5000) throw new Error("runs forever");
      return 60;
    });
    const all = regions.flatMap(text);
    expect(all.filter((t) => /^m\d/.test(t!))).toHaveLength(5);
    expect(all.filter((t) => t === "m-total")).toHaveLength(1);
  });

  it("makes the last two columns about equal", () => {
    const [page] = fillColumns([table("one", 30)], 700, 700);
    expect(Math.abs(page.columns[0].used - page.columns[1].used)).toBeLessThanOrEqual(30);
  });

  it("fills three columns with short blocks, none of them cut, in their order", () => {
    const blocks = Array.from({ length: 17 }, (_, i) => table(`g${i}-`, (i % 5) + 1, true));
    const [page, ...more] = fillColumns(blocks, 500, 700, { count: 3, gap: 6 });
    expect(more).toEqual([]);
    expect(page.columns).toHaveLength(3);
    expect(page.columns.flatMap(text).filter((t) => /^g\d+-$/.test(t!))).toEqual(blocks.map((b) => b.title!.node));
    // About equal: no column is a whole block longer than another.
    const used = page.columns.map((column) => column.used);
    expect(Math.max(...used) - Math.min(...used)).toBeLessThanOrEqual(90);
    expect(page.columns[0].rows.filter((r) => !r.node).every((r) => r.h === 6)).toBe(true);
  });

  it("goes on over many pages, the last of them short", () => {
    const pages = fillColumns([table("long", 200)], 300, 500, { count: 3 });
    pages.forEach((p, i) => p.columns.forEach((column) => expect(column.used).toBeLessThanOrEqual(i ? 500 : 300)));
    expect(pages.flatMap((p) => p.columns).flatMap(text).filter((t) => /^long\d/.test(t!))).toHaveLength(200);
    const last = pages[pages.length - 1];
    const used = last.columns.map((column) => column.used);
    expect(last.height).toBeLessThan(450);
    expect(Math.min(...used)).toBeGreaterThan(last.height - 40);
  });

  it("names the month again where a column begins in the middle of it", () => {
    const month = (name: string, count: number) => {
      const head = row(name);
      return Array.from({ length: count }, (_, i) => row(`${name}${i}`, 10, head));
    };
    const book: Section<string> = { title: row("book"), again: row("book again"), rows: [...month("april", 6), ...month("may", 9)] };
    // 100 high: the title, April with its 6, May and one entry would leave May almost alone, but it fits.
    const [first, second] = fillRegions([book], () => 100);
    expect(text(first)).toEqual(["book", "april", ...Array.from({ length: 6 }, (_, i) => `april${i}`), "may", "may0"]);
    expect(text(second).slice(0, 3)).toEqual(["book again", "may", "may1"]);
    // A month's name is never the last thing in a column.
    const [short] = fillRegions([book], () => 95);
    expect(text(short).pop()).toBe("april5");
  });
});

describe("filling gaps", () => {
  const keep = (name: string, h: number) => ({ title: { h, node: name }, rows: [], keep: true });
  const names = (sections: ReturnType<typeof keep>[]) =>
    fillRegions(sections, (region) => (region ? 100 : 40), { fillGaps: true }).map((r) => r.rows.map((row) => row.node).filter(Boolean));
  it("never puts a group before the statement it belongs to", () => {
    expect(names([keep("Capital A/c", 80), keep("Interest", 20)])).toEqual([[], ["Capital A/c"], ["Interest"]]);
  });
  it("lets a later group take the room after it", () => {
    expect(names([keep("Balance Sheet", 20), keep("Big", 90), keep("Loans", 5)])).toEqual([["Balance Sheet", "Loans"], ["Big"]]);
  });

  it("carries on what should stay whole where too much paper would stay empty without it", () => {
    const pages = (most: number | true) => {
      const card = { title: { h: 10, node: "Studio" }, again: { h: 10, node: "Studio again" }, rows: Array.from({ length: 24 }, (_, i) => ({ h: 10, node: "book" + i })), keep: most };
      return fillRegions([keep("Interest", 100), card], () => 300).map((page) => page.rows.map((row) => row.node).filter(Boolean));
    };
    // 188 are left under the first, the other is 250 high.
    [true, 200].forEach((most) => expect(pages(most as true).map((page) => page.slice(0, 2)), String(most)).toEqual([["Interest"], ["Studio", "book0"]]));
    const [first, second] = pages(150);
    expect(first.slice(0, 3)).toEqual(["Interest", "Studio", "book0"]);
    expect(second[0]).toBe("Studio again");
    expect([...first, ...second].filter((node) => /^book/.test(node!))).toHaveLength(24);
  });

  it("leaves more than a line or two for the next page when it carries such a one on", () => {
    // 188 are left and 20 rows of the 22 would go in.
    const card = { ...table("s", 22), title: row("s", 0), rows: Array.from({ length: 22 }, (_, i) => row("s" + i, 9)), keep: 150 };
    const [first, second] = fillRegions([table("a", 7, true), card], () => 300);
    expect(text(first).filter((t) => /^s\d/.test(t!))).toHaveLength(16);
    expect(text(second)).toEqual(["s-again", ...Array.from({ length: 6 }, (_, i) => "s" + (16 + i)), "s-total"]);
  });

  it("does not cut a short table in two only to make the columns equal", () => {
    const pages = fillColumns([{ title: { h: 10, node: "Bank Accounts" }, rows: Array.from({ length: 8 }, (_, i) => ({ h: 10, node: "bank" + i })), keep: true }], 700, 700);
    expect(pages).toHaveLength(1);
    expect(pages[0].columns.map((column) => column.rows.length)).toEqual([9, 0]);
  });
});

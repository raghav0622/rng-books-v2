import { describe, expect, it } from "vitest";
import { GAP, Region, Row, Section, fillColumns, fillRegions, breakLines, lineCount, textWidth } from "@/core/report-pdf/pageFill";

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
      const regions = pages.flatMap((p) => [p.left, p.right]);
      regions.forEach((r, i) => expect(r.used).toBeLessThanOrEqual(i < 2 ? 130 : 300));
      expect(regions.flatMap(text).filter((t) => /^[pqr]\d/.test(t!))).toHaveLength(sections.reduce((s, x) => s + x.rows.length, 0));
    }
  });

  it("makes the last two columns about equal", () => {
    const [page] = fillColumns([table("one", 30)], 700, 700);
    expect(Math.abs(page.left.used - page.right.used)).toBeLessThanOrEqual(30);
  });
});

it("counts the lines of a narration", () => {
  expect(lineCount("cng", 7.6, 100)).toBe(1);
  expect(lineCount("By Cash Actual · a long narration that runs on and on", 7.6, 120, 14)).toBe(2);
  // A UPI reference has no spaces and is broken by itself.
  expect(lineCount("UPI/112233445566778899/PAYMENTFROMPHONE", 7.6, 100)).toBe(3);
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
});

describe("breaking lines", () => {
  it("keeps every character and every line within the column", () => {
    const text = "To Cash Actual · UPI/112233445566778899/PAYMENTFROMPHONE@okicici paid for the car";
    const out = breakLines(text, 7.6, 90, 14, 3);
    expect(out).toHaveLength(text.length);
    expect(out.join("").replace(/-\n/g, "").replace(/\n/g, " ")).toBe(text);
    out.join("").split("\n").forEach((line) => expect(textWidth(line, 7.6)).toBeLessThanOrEqual(90));
  });
});

it("leaves room for the line break itself, which the PDF library draws as wide as a letter", () => {
  const line = "By Professional Fees in HDFC Current";
  const wide = textWidth(line, 7.2);
  // One line needs no line break: it may fill the column.
  expect(breakLines(line, 7.2, wide + 1).join("")).toBe(line);
  // The same words with more after them: without the room, "Current" and then "A/c" would fall off the row.
  expect(breakLines(line + " A/c", 7.2, wide + 2).join("")).toBe("By Professional Fees in HDFC\nCurrent A/c");
  expect(breakLines(line + " A/c", 7.2, wide + 4).join("")).toBe(line + "\nA/c");
});

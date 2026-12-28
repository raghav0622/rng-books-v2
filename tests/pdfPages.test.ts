import { describe, expect, it } from "vitest";
import { PAGE_HEIGHT, type R, type S, strip } from "@/core/report-pdf/look";
import { layPages } from "@/core/report-pdf/pages";

const row = (h: number, id?: string): R => strip(h, () => undefined, id ? { mark: { id, name: id } } : {});
const block = (id: string, h: number): S => ({ title: row(10, id), rows: [row(h - 10)], keep: true });
const bottom = (sheet: { y: number; rows: R[] }[]) => Math.max(...sheet.map((part) => part.y + part.rows.reduce((sum, r) => sum + r.h, 0)));

describe("laying the parts of a report on pages", () => {
  it("knows on which page everything is, before anything is drawn", () => {
    const { sheets, marks } = layPages([
      { sections: [block("cover", 100), block("contents", 300)] },
      { sections: [block("balance sheet", 400)], newPage: true },
      { sections: Array.from({ length: 9 }, (_, i) => block("book" + i, 330)), columns: 2, newPage: true },
    ]);
    expect(sheets).toHaveLength(5);
    expect([marks.get("cover")!.page, marks.get("contents")!.page, marks.get("balance sheet")!.page]).toEqual([1, 1, 2]);
    // Two under each other in a column, four on a page.
    expect(Array.from({ length: 9 }, (_, i) => marks.get("book" + i)!.page)).toEqual([3, 3, 3, 3, 4, 4, 4, 4, 5]);
  });

  it("puts what follows under what is there, and never over the end of the page", () => {
    const { sheets, marks } = layPages([{ sections: [block("a", 200)] }, { sections: [block("b", 200)] }, { sections: [block("c", PAGE_HEIGHT - 300)] }]);
    expect([marks.get("a")!.page, marks.get("b")!.page, marks.get("c")!.page]).toEqual([1, 1, 2]);
    expect(marks.get("b")!.y).toBeGreaterThan(marks.get("a")!.y + 199);
    sheets.forEach((sheet) => expect(bottom(sheet)).toBeLessThanOrEqual(PAGE_HEIGHT + 0.01));
  });

  it("makes a statement as large as its page allows, up to a limit", () => {
    const height = (natural: number, most: number) => {
      const { sheets } = layPages([{ fit: { most, make: (scale) => [{ sections: [block("statement", natural * scale)] }] }, newPage: true }]);
      return { pages: sheets.length, used: bottom(sheets[0]) };
    };
    expect(height(600, 1.5).pages).toBe(1);
    expect(height(600, 1.5).used).toBeGreaterThan(PAGE_HEIGHT * 0.94);
    // A short one stays readable, it is not blown up to fill the paper.
    expect(height(200, 1.5).used).toBeCloseTo(300, 0);
  });

  it("makes a statement and the cards of its groups larger together, so none of them moves to another page", () => {
    const { sheets, marks } = layPages([
      { fit: { most: 1.5, make: (scale) => [{ sections: [block("statement", 300 * scale)] }, { sections: ["a", "b", "c", "d"].map((id) => block(id, 100 * scale)), columns: 2 }] }, newPage: true },
    ]);
    expect(sheets).toHaveLength(1);
    expect(marks.size).toBe(5);
    expect(bottom(sheets[0])).toBeGreaterThan(PAGE_HEIGHT * 0.9);
  });

  it("takes no more pages than at its usual size when one is not enough, but fills those", () => {
    const rows = Array.from({ length: 100 }, () => row(12));
    const { sheets } = layPages([{ fit: { most: 1.5, make: (scale) => [{ sections: [{ title: row(20 * scale, "long"), again: row(20 * scale), rows: rows.map((r) => strip(r.h * scale, r.node)) }] }] } }]);
    expect(sheets).toHaveLength(2);
    const height = sheets.flatMap((sheet) => sheet.flatMap((part) => part.rows))[1].h;
    expect(height).toBeGreaterThan(14);
    expect(sheets.flatMap((sheet) => sheet.flatMap((part) => part.rows)).filter((r) => r.h === height)).toHaveLength(100);
  });

  it("makes a long list a little smaller when that saves a page with little on it, else not", () => {
    const list = (count: number) => {
      const { sheets } = layPages([{ fit: { least: 0.9, most: 1, make: (scale) => [{ sections: [{ rows: Array.from({ length: count }, () => row(10 * scale)) }] }] } }]);
      return { pages: sheets.length, height: sheets[0][0].rows[0].h };
    };
    const most = Math.floor(PAGE_HEIGHT / 10);
    expect(list(most)).toEqual({ pages: 1, height: 10 });
    expect(list(most + 3).pages).toBe(1);
    expect(list(most + 3).height).toBeGreaterThan(9);
    // Half of a page more is worth its paper, and so is what even small letters do not save.
    expect(list(Math.round(most * 1.5))).toEqual({ pages: 2, height: 10 });
    expect(list(Math.round(most * 1.2))).toEqual({ pages: 2, height: 10 });
  });

  it("makes parts a little smaller when that closes a hole at the end of a page", () => {
    const pages = (a: number, b: number) => {
      const { sheets } = layPages([{ fit: { least: 0.9, most: 1, make: (scale) => [{ sections: [block("a", a * scale)] }, { sections: [block("b", b * scale)] }] } }]);
      return [sheets.length, Math.round(sheets[0][0].rows.reduce((sum, r) => sum + r.h, 0) * 100) / 100];
    };
    // The last page is more than half full, but the two of them fit on one.
    expect(pages(340, 440)[0]).toBe(1);
    // Not for nothing: these need two pages at any size.
    expect(pages(440, 500)).toEqual([2, 440]);
  });

  it("puts something short under what is there though the page is almost full", () => {
    const page = (height: number) => layPages([{ sections: [block("books", PAGE_HEIGHT - 90)] }, { sections: [block("transfers", height)], columns: 2, heading: { title: row(20) } }]).marks.get("transfers")!.page;
    expect(page(50)).toBe(1);
    expect(page(70)).toBe(2);
  });

  it("keeps the title over columns with what is under it", () => {
    const title = row(30, "title");
    const again = row(15);
    const part = { heading: { title, again }, columns: 2, sections: Array.from({ length: 30 }, (_, i) => block("card" + i, 100)) };
    const { sheets, marks } = layPages([{ sections: [block("before", PAGE_HEIGHT - 120)] }, part]);
    // 120 are left: too little for the title and a card, so both go on.
    expect([marks.get("title")!.page, marks.get("card0")!.page]).toEqual([2, 2]);
    expect(marks.get("card0")!.y).toBe(30);
    // On the next pages the columns begin under the shorter title.
    // Six cards go in a column, so the thirteenth is the first there.
    expect([marks.get("card11")!.page, marks.get("card12")!.page, marks.get("card12")!.y]).toEqual([2, 3, 15]);
    sheets.forEach((sheet) => expect(bottom(sheet)).toBeLessThanOrEqual(PAGE_HEIGHT + 0.01));
  });
});

import { expect } from "vitest";
import { KNOWN, textWidth } from "@/core/report-pdf/letters";
import { PAGE } from "@/core/report-pdf/look";
import type { Paper } from "@/core/report-pdf/pdfFile";
import type { Pen } from "@/core/report-pdf/pen";

export type Said = { words: string; from: number; to: number; base: number; size: number; page: number };
/** What a page would show, and where. */
export function readPaper(paper: Paper) {
  const said: Said[] = [];
  const links: { to: string; page: number; x: number; y: number; w: number; h: number }[] = [];
  paper.pages.forEach((draw, at) => {
    const pen: Pen = {
      text: (words, x, base, size, look = {}) => {
        const wide = textWidth(words, size, look.bold);
        const from = look.to === "right" ? x - wide : look.to === "middle" ? x - wide / 2 : x;
        said.push({ words, from, to: from + wide, base, size, page: at + 1 });
      },
      box: () => undefined,
      line: () => undefined,
      within: (_x, _y, _w, _h, _round, inside) => inside(),
      link: (x, y, w, h, to) => void links.push({ to, page: at + 1, x, y, w, h }),
    };
    draw(pen);
  });
  return { said, links };
}

/** Everything is on its page, can be written, and stands over nothing else. */
export function expectNeat(paper: Paper, side = PAGE.side) {
  const { said } = readPaper(paper);
  expect(paper.pages.length).toBeGreaterThan(0);
  said.forEach((one) => {
    expect(one.from, one.words).toBeGreaterThanOrEqual(side - 0.1);
    expect(one.to, one.words).toBeLessThanOrEqual(PAGE.width - side + 0.1);
    expect(one.base, one.words).toBeGreaterThan(10);
    expect(one.base, one.words).toBeLessThan(PAGE.height - 10);
    expect(KNOWN.test(one.words), one.words).toBe(true);
    expect(one.words).not.toMatch(/undefined|NaN|\[object/);
  });
  // Words that share a line may not touch each other.
  const lines = new Map<string, Said[]>();
  said.filter((one) => one.words.trim()).forEach((one) => {
    const key = one.page + ":" + Math.round(one.base * 2);
    lines.set(key, [...(lines.get(key) ?? []), one]);
  });
  lines.forEach((line) => {
    line.sort((a, b) => a.from - b.from);
    line.slice(1).forEach((one, i) => expect(one.from, `${line[i].words} | ${one.words} (page ${one.page})`).toBeGreaterThanOrEqual(line[i].to - 0.3));
  });
  // No page is left without anything on it.
  paper.pages.forEach((_, at) => expect(said.filter((one) => one.page === at + 1).length).toBeGreaterThan(4));
}

import { fireDateString } from "@/schema-utils";
import { tokens } from "../theme/tokens";
import type { Report } from "./config";
import { CAPITAL, shorten, textWidth, wrapRuns } from "./letters";
import { C, FULL, GUTTER, HAIR, LEADING, PAD, PAGE_HEIGHT, type R, type S, SIZE, baseIn, partTitle, putLines, ruleOff, strip } from "./look";
import { GAP, fillColumns } from "./pageFill";
import type { Part } from "./pages";

const BAND = 60;
/** From this height the band is the cover of the report: the name stands large in it. */
const COVER = 96;

/** Whose report it is, and for which days. */
function band({ fy, config }: Report, height: number): R {
  const inner = FULL - 28;
  const days = `${fireDateString(fy.fyStart)} to ${fireDateString(fy.fyEnd)}`;
  const pan = fy.company.panCard ? `PAN ${fy.company.panCard}` : "";
  if (height < COVER) {
    const title = wrapRuns([{ text: fy.company.name, bold: true, color: C.ink }], 17, inner - textWidth(config.title, 10.5, true) - 16);
    const h = height + (title.length - 1) * 17 * LEADING;
    return strip(h, (pen, x, y) => {
      pen.box(x, y, FULL, h, { fill: tokens.glow, round: 8 });
      putLines(pen, title, x + 14, y + 27, 17);
      pen.text(config.title, x + FULL - 14, y + 27, 10.5, { bold: true, color: C.text, to: "right" });
      pen.text(`Financial year ${fy.name}, ${days}`, x + 14, y + h - 14, 8.6, { color: C.text });
      if (pan) pen.text(pan, x + FULL - 14, y + h - 14, 8.6, { color: C.text, to: "right" });
    });
  }
  const write = (size: number) => wrapRuns([{ text: fy.company.name, bold: true, color: C.ink }], size, inner);
  /** Where the first line of the name stands, over the line at the bottom. */
  const first = (size: number) => height - 46 - (write(size).length - 1) * size * LEADING;
  let size = Math.min(34, 17 + (height - BAND) * 0.19);
  while (size > 12 && first(size) < 36 + size * CAPITAL) size -= 1;
  const name = write(size);
  return strip(height, (pen, x, y) => {
    pen.box(x, y, FULL, height, { fill: tokens.glow, round: 10 });
    pen.text(config.title, x + 14, y + 28, 13, { bold: true, color: C.text });
    if (pan) pen.text(pan, x + FULL - 14, y + 28, 10, { color: C.text, to: "right" });
    putLines(pen, name, x + 14, y + first(size), size);
    ruleOff(pen, x + FULL - 14, inner, y + height - 34);
    pen.text(`Financial year ${fy.name}`, x + 14, y + height - 14, 11, { bold: true, color: C.text });
    pen.text(days, x + FULL - 14, y + height - 14, 11, { bold: true, color: C.text, to: "right" });
  });
}

export type ContentsBlock = { title: string; note?: string; /** The colour its name lies on. */ ground?: string; entries: { id: string; label: string; note?: string }[] };

function contentsBlock(report: Report, { title, note, ground, entries }: ContentsBlock, width: number, scale: number): S {
  const size = SIZE * scale;
  const heading = (goesOn: boolean): R => {
    const height = size * 1.9;
    return strip(height, (pen, x, y) => {
      const base = baseIn(y, height, size * 1.04);
      pen.box(x, y, width, height, { fill: ground ?? C.soft, round: 4 });
      pen.text(shorten(goesOn ? title + ", continued" : title, size * 1.04, width - PAD * 2 - textWidth(note ?? "", size * 0.86) - 6, true), x + PAD, base, size * 1.04, { bold: true, color: C.ink });
      if (note) pen.text(note, x + width - PAD, base, size * 0.86, { color: C.muted, to: "right" });
    });
  };
  const rows = entries.map((entry): R => {
    const height = size * 1.58;
    return strip(height, (pen, x, y) => {
      const base = baseIn(y, height, size);
      const page = String(report.pageOf(entry.id) ?? "");
      const end = x + width - PAD;
      const from = end - textWidth(page, size, true) - 5;
      const said = shorten(entry.label, size, from - x - PAD - 8);
      const label = x + PAD + textWidth(said, size);
      pen.text(said, x + PAD, base, size, { color: C.text });
      let line = label + 5;
      if (entry.note && label + 6 + textWidth(entry.note, size * 0.86) + 12 < from) {
        pen.text(entry.note, label + 6, base, size * 0.86, { color: C.muted });
        line += 6 + textWidth(entry.note, size * 0.86);
      }
      if (line < from) pen.line(line, base - 0.4, from, base - 0.4, C.line, HAIR);
      pen.text(page, end, base, size, { bold: true, color: C.ink, to: "right" });
      pen.link(x, y, width, height, entry.id);
    });
  });
  return { title: heading(false), again: heading(true), rows, keep: true };
}

const LARGEST = 1.4;
/** From this size on the letters are easy to read from afar. */
const EASY = 1.2;
export const CONTENTS_ID = "contents";

/** The name of the report, and under it the contents over the whole page. */
export function firstPage(report: Report, blocks: ContentsBlock[] | null): Part[] {
  if (!blocks) return [{ sections: [{ rows: [band(report, BAND)], keep: true }] }];
  const title = partTitle({ id: CONTENTS_ID, title: "Contents", size: 13 });
  const gap = (scale: number) => 7 * scale;
  const made = (columns: number, scale: number) => blocks.map((block) => contentsBlock(report, block, (FULL - GUTTER * (columns - 1)) / columns, scale));
  /** How much of the page the contents take, their title with them; more than there is when they do not fit. */
  const height = (columns: number, scale: number) => {
    const pages = fillColumns(made(columns, scale), PAGE_HEIGHT - BAND - GAP - title.h, PAGE_HEIGHT, { count: columns, gap: gap(scale) });
    return pages.length > 1 || !pages[0].height ? Infinity : title.h + pages[0].height;
  };
  const tried = [1, 2, 3].map((columns) => {
    let scale = LARGEST;
    while (scale > 1 && height(columns, scale) === Infinity) scale -= 0.02;
    return { columns, scale, used: height(columns, scale) };
  });
  const fitting = tried.filter(({ used }) => used < Infinity);
  // As few columns as go with large letters.
  const { columns, scale, used } = fitting.find((one) => one.scale >= EASY) ?? fitting.sort((a, b) => b.scale - a.scale)[0] ?? tried[2];
  // What the contents leave of the page is the cover.
  const cover = used === Infinity ? BAND : Math.max(BAND, PAGE_HEIGHT - GAP - used - 1);
  return [{ sections: [{ rows: [band(report, cover < COVER ? BAND : cover)], keep: true }] }, { columns, gap: gap(scale), heading: { title }, sections: made(columns, scale) }];
}

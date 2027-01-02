import { type CardSection, fillCards } from "./cardFill";
import { C, COLUMN, EDGE, FULL, GUTTER, PAGE_HEIGHT, type R, type S, drawRows, outlined } from "./look";
import { type ColumnPage, GAP, type Mark, type Region, fillColumns, fillRegions, sectionHeight, sum } from "./pageFill";
import type { Draw } from "./pen";

export type Part = {
  sections?: S[];
  /**
   * Made as large as they can be on the fewest pages they need: 1 is the usual
   * size, `most` the largest, `least` the smallest that is tried to save a page.
   */
  fit?: { least?: number; most: number; make: (scale: number) => Part[] };
  /** Parts that depend on how many pages they would take from here; 1 when they fit on the one begun. */
  choose?: (pages: (parts: Part[]) => number) => Part[];
  /** Heads with their entries, two beside each other. */
  cards?: CardSection<Draw | null>;
  /** Newspaper columns, this many. */
  columns?: number;
  /** Over the columns: a title where they begin, and what stands there on the pages after that. */
  heading?: { title: R; again?: R };
  /** Between two sections. */
  gap?: number;
  /** Begins on a page of its own; "free": only where that costs no paper. */
  newPage?: boolean | "free";
};

/** Strips that stand under one another, from here on the page. */
export type Placed = { x: number; y: number; width: number; rows: R[] };
export type Sheet = Placed[];
/** Where a mark is: its page, counted from 1, and how far down. */
export type Place = Mark & { page: number; y: number };
export type Pages = { sheets: Sheet[]; marks: Map<string, Place> };

/** Too little is left for a heading and some lines. */
const LOW = 110;
const STEP = 0.02;
/** So much empty paper, in pages, is worth smaller letters if they save a page. */
const WASTE = 0.55;
/** A little is left at the end of every page. */
const SLACK = 0.2;

const cardsBeside = (left: R[], right: R[]): Draw => (pen, x, y) => {
  drawRows(pen, left, x, y, COLUMN);
  drawRows(pen, right, x + COLUMN + GUTTER, y, COLUMN);
};
/** One card over the whole width, its entries in two columns with a strong line between. */
const cardOver = (title: R, left: R[], right: R[]): Draw => (pen, x, y) => {
  const bare = (rows: R[]) => rows.map(({ h, node }) => ({ h, node }));
  const height = Math.max(...[left, right].map((rows) => rows.reduce((total, row) => total + row.h, 0)));
  outlined(pen, x, y, FULL, title.h + height, () => {
    title.node?.(pen, x, y, FULL);
    // All in one column: no half of the card stays empty, and the amounts stand at its edge.
    if (!right.length) return drawRows(pen, bare(left), x, y + title.h, FULL);
    drawRows(pen, bare(left), x, y + title.h, FULL / 2);
    drawRows(pen, bare(right), x + FULL / 2, y + title.h, FULL / 2);
    pen.line(x + FULL / 2, y + title.h, x + FULL / 2, y + title.h + height, C.edge, EDGE);
  });
};

/** How much paper is empty: under the last lines, and where what comes next did not fit. */
const empty = (sheets: Sheet[]) =>
  sheets.reduce((total, sheet, at) => {
    const end = Math.max(0, ...sheet.map(({ y, rows }) => y + sum(rows)));
    // Nothing of it is on the page begun before: that end is not its own.
    return end ? total + Math.max(0, 1 - end / PAGE_HEIGHT - (at < sheets.length - 1 ? SLACK : 0)) : total;
  }, 0);

/** All of a part goes in the little room that is left. */
function short({ sections = [], columns, gap = GAP, heading, cards, fit, choose }: Part, room: number) {
  if (fit || choose || cards) return false;
  const free = room - (heading?.title.h ?? 0);
  if (columns) return free > 0 && fillColumns(sections, free, PAGE_HEIGHT, { count: columns, gap }).length === 1;
  return sections.reduce((height, section) => height + sectionHeight(section) + GAP, -GAP) <= free;
}

/** Lays parts one after another; `used` is how much of the page is taken where they begin. */
function lay(parts: Part[], used = PAGE_HEIGHT) {
  /** The page begun before is the first one here, its own strips left out. */
  const sheets: Sheet[] = used < PAGE_HEIGHT ? [[]] : [];
  const put = (x: number, y: number, width: number, rows: R[]) => {
    if (rows.length) sheets[sheets.length - 1].push({ x, y, width, rows });
  };
  const place = (index: number, height: number, inside: (y: number) => void) => {
    if (index > 0 || !sheets.length || used >= PAGE_HEIGHT) {
      sheets.push([]);
      used = 0;
    }
    const y = used + (used ? GAP : 0);
    inside(y);
    used = y + height;
  };
  const underOther = (regions: Region<Draw | null>[]) =>
    regions.forEach((region, index) => {
      if (region.rows.length) place(index, region.used, (y) => put(0, y, FULL, region.rows));
      else if (index === 0) used = PAGE_HEIGHT;
    });
  const newspaper = (sections: S[], first: number, { columns: count = 2, gap, heading }: Part) => {
    const over = [heading?.title, heading?.again];
    const height = (at: number) => over[at ? 1 : 0]?.h ?? 0;
    let pages: ColumnPage<Draw | null>[] = fillColumns(sections, first - height(0), PAGE_HEIGHT - height(1), { count, gap });
    // Nothing fits under the title: both go to the next page.
    if (pages.length > 1 && !pages[0].height) {
      used = PAGE_HEIGHT;
      pages = fillColumns(sections, PAGE_HEIGHT - height(0), PAGE_HEIGHT - height(1), { count, gap });
    }
    pages.forEach((page, index) => {
      const title = over[index ? 1 : 0];
      const width = (FULL - GUTTER * (count - 1)) / count;
      place(index, height(index) + page.height, (y) => {
        if (title) put(0, y, FULL, [title]);
        page.columns.forEach((column, at) => put(at * (width + GUTTER), y + height(index), width, column.rows));
      });
    });
  };
  /** A page of its own takes none more than going on here does, and leaves no page before it mostly empty. */
  const isFree = (part: Part) => {
    if (used < PAGE_HEIGHT / 2) return false;
    const pages = (from?: number) => lay([{ ...part, newPage: false }], from).sheets.length;
    return used >= PAGE_HEIGHT || 1 + pages() <= pages(used);
  };
  const add = (part: Part) => {
    const { sections = [], fit, cards, choose, newPage } = part;
    if (!sections.length && !cards && !fit && !choose) return;
    const left = PAGE_HEIGHT - used - (used ? GAP : 0);
    if ((newPage === "free" ? isFree(part) : newPage) || (left < LOW && !short(part, left))) used = PAGE_HEIGHT;
    const first = used >= PAGE_HEIGHT ? PAGE_HEIGHT : left;
    if (choose) choose((some) => lay(some, used).sheets.length).forEach(add);
    else if (cards) underOther(fillCards(cards, first, PAGE_HEIGHT, { beside: cardsBeside, wide: cardOver }));
    else if (part.columns) newspaper(sections, first, part);
    else if (!fit) underOther(fillRegions(sections, (region) => (region ? PAGE_HEIGHT : first), { fillGaps: true }));
    else {
      const { least = 1, most, make } = fit;
      const at = (scale: number) => {
        const made = make(scale);
        const end = lay(made, used);
        return { made, pages: end.sheets.length, empty: empty(end.sheets) };
      };
      let best = at(most);
      if (best.pages > 1 && (most > 1 || best.empty > WASTE)) {
        const small = at(least);
        for (let scale = most - STEP; best.pages > small.pages; scale -= STEP) best = scale > least ? at(scale) : small;
      }
      best.made.forEach(add);
    }
  };
  parts.forEach(add);
  return { sheets, used };
}

/** Puts the parts on pages, one after another; each begins where the last one ended. */
export function layPages(parts: Part[]): Pages {
  const { sheets } = lay(parts);
  const marks = new Map<string, Place>();
  sheets.forEach((sheet, index) =>
    sheet.forEach(({ y, rows }) => {
      let top = y;
      rows.forEach((row) => {
        if (row.mark && !marks.has(row.mark.id)) marks.set(row.mark.id, { ...row.mark, page: index + 1, y: top });
        top += row.h;
      });
    })
  );
  return { sheets, marks };
}

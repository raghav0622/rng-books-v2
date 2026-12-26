/** A strip of known height: a table row, a heading, a gap. */
export type Row<N = unknown> = {
  h: number;
  node: N;
  /** Column headings of this row's table; drawn above the first row of the table on every page. */
  head?: Row<N>;
  /** Part of a table that is drawn with an outline. */
  box?: boolean;
};

export type Section<N = unknown> = {
  title?: Row<N>;
  /** Heading used when the section goes on in the next column or page. */
  again?: Row<N>;
  rows: Row<N>[];
  /** Totals: never left alone, at least two rows stay with it. */
  foot?: Row<N>;
  /** Never cut, unless it is taller than a whole page. */
  keep?: boolean;
};

export type Region<N = unknown> = { rows: Row<N>[]; used: number };

/** Space between two sections. */
export const GAP = 12;
const MIN_ROWS = 4;

export const sum = (rows: Row[]) => rows.reduce((total, row) => total + row.h, 0);

/** The rows with each table's headings put in. */
function withHeads<N>(rows: Row<N>[]): Row<N>[] {
  const out: Row<N>[] = [];
  let head: Row<N> | undefined;
  rows.forEach((row) => {
    if (row.head && row.head !== head) out.push(row.head);
    head = row.head;
    out.push(row);
  });
  return out;
}

const drawn = <N,>(s: Section<N>): Row<N>[] => [
  ...(s.title ? [s.title] : []),
  ...withHeads(s.rows),
  ...(s.foot ? [s.foot] : []),
];

const heights = new WeakMap<object, number>();
export function sectionHeight(s: Section) {
  let height = heights.get(s);
  if (height === undefined) heights.set(s, (height = sum(drawn(s))));
  return height;
}

/**
 * Puts sections one after another into regions (pages, or columns of pages) of
 * the given heights. A `keep` section that does not fit goes to the next region
 * whole, and with `fillGaps` a later section that fits takes the room left;
 * never before the first section, which is what the others belong to.
 */
export function fillRegions<N>(
  sections: Section<N>[],
  heightOf: (region: number) => number,
  { fillGaps = false }: { fillGaps?: boolean } = {}
): Region<N>[] {
  const queue = [...sections];
  const regions: Region<N>[] = [{ rows: [], used: 0 }];
  const put = (rows: Row<N>[]) => {
    const region = regions[regions.length - 1];
    if (region.used) {
      region.rows.push({ h: GAP, node: null as N });
      region.used += GAP;
    }
    region.rows.push(...rows);
    region.used += sum(rows);
  };
  const next = () => regions.push({ rows: [], used: 0 });

  while (queue.length) {
    const index = regions.length - 1;
    const { used } = regions[index];
    const room = heightOf(index) - used - (used ? GAP : 0);
    const section = queue[0];
    const height = sectionHeight(section);
    if (height <= room) {
      put(drawn(section));
      queue.shift();
      continue;
    }
    // Another region of any later size may be taller than this one.
    const taller = Math.max(heightOf(index + 1), heightOf(index + 2));
    if (section.keep && height <= taller) {
      const other = fillGaps && queue.length < sections.length ? queue.findIndex((s, i) => i > 0 && sectionHeight(s) <= room) : -1;
      if (other > 0) put(drawn(queue.splice(other, 1)[0]));
      else next();
      continue;
    }
    let count = 0;
    let taken = section.title?.h ?? 0;
    let head: Row<N> | undefined;
    for (const row of section.rows) {
      taken += row.h + (row.head && row.head !== head ? row.head.h : 0);
      head = row.head;
      if (taken > room) break;
      count += 1;
    }
    if (section.foot) count = Math.min(count, Math.max(0, section.rows.length - 2));
    const fresh = !used && taller <= heightOf(index);
    if (count < Math.min(MIN_ROWS, section.rows.length) && !fresh) {
      next();
      continue;
    }
    count = Math.max(1, count);
    put(drawn({ title: section.title, rows: section.rows.slice(0, count) }));
    queue[0] = { ...section, title: section.again ?? section.title, rows: section.rows.slice(count) };
    if (!queue[0].rows.length && !section.foot) queue.shift();
    next();
  }
  return regions;
}

export type ColumnPage<N = unknown> = { left: Region<N>; right: Region<N>; height: number };

/**
 * Newspaper columns: down the left, then the right, then the next page. `first`
 * is the room left on the page already begun. The last page's two columns are
 * made about equal, so what follows can start right below them.
 */
export function fillColumns<N>(sections: Section<N>[], first: number, page: number): ColumnPage<N>[] {
  if (!sections.length) return [];
  const height = (region: number) => (region < 2 ? first : page);
  const pages = Math.ceil(fillRegions(sections, height).length / 2);
  const last = (pages - 1) * 2;
  let best = fillRegions(sections, height);
  for (let size = 60; size < height(last); size += 6) {
    const tried = fillRegions(sections, (region) => (region === last || region === last + 1 ? size : height(region)));
    if (tried.length <= pages * 2) {
      best = tried;
      break;
    }
  }
  const empty: Region<N> = { rows: [], used: 0 };
  return Array.from({ length: pages }, (_, i) => {
    const left = best[i * 2] ?? empty;
    const right = best[i * 2 + 1] ?? empty;
    return { left, right, height: Math.max(left.used, right.used) };
  });
}

/* Widths of the characters from space to ~ in the two fonts the PDF uses, in 1/1000 of the size. */
const MEDIUM = [249, 268, 324, 610, 568, 734, 639, 169, 349, 353, 442, 557, 220, 328, 279, 396, 568, 568, 568, 568, 568, 568, 568, 568, 568, 568, 265, 238, 508, 560, 521, 486, 895, 666, 631, 653, 653, 565, 549, 681, 710, 282, 555, 630, 541, 875, 710, 690, 639, 690, 624, 604, 607, 652, 647, 880, 633, 609, 602, 274, 418, 274, 427, 451, 322, 541, 563, 523, 564, 537, 354, 567, 555, 255, 250, 522, 255, 870, 556, 569, 563, 568, 352, 516, 333, 556, 495, 743, 503, 487, 503, 335, 251, 335, 665];
const BLACK = [249, 276, 317, 581, 579, 742, 674, 154, 353, 352, 465, 534, 270, 450, 302, 351, 579, 579, 579, 579, 579, 579, 579, 579, 579, 579, 300, 288, 510, 585, 513, 509, 896, 681, 645, 656, 646, 560, 547, 682, 703, 302, 562, 640, 542, 876, 702, 690, 651, 690, 652, 626, 630, 665, 661, 869, 638, 628, 610, 282, 426, 282, 447, 441, 339, 531, 563, 520, 562, 544, 362, 575, 564, 275, 270, 547, 275, 861, 564, 562, 563, 562, 379, 512, 343, 564, 517, 726, 515, 518, 515, 325, 255, 325, 632];

const OTHER: Record<string, number> = { "·": 290, "₹": 600, "–": 600, "—": 800 };

export const textWidth = (text: string, size: number, bold = false) =>
  Array.from(text).reduce((total, ch) => total + ((bold ? BLACK : MEDIUM)[ch.charCodeAt(0) - 32] ?? OTHER[ch] ?? 700), 0) * (size / 1000);

/** Words stay whole; only one too long for a column (a UPI reference) may break. */
export const breakWord = (word: string) => (word.length > 16 ? word.match(/.{1,6}/g) ?? [word] : [word]);

/** The PDF library gives the "\n" at the end of a line room too, as for a letter: this much of the font size. */
const LINE_BREAK = 0.45;

/**
 * The text with its line breaks for a column of this width, one string for each
 * of its characters, so a part of it can still be cut out. `bold` is how many
 * of its first characters are bold, `plain` how many before those are not.
 */
export function breakLines(text: string, size: number, width: number, bold = 0, plain = 0, lineBreak = LINE_BREAK): string[] {
  const out = text.split("");
  const words = text.split(" ");
  let used = 0;
  let from = 0;
  words.forEach((word, wordIndex) => {
    const heavy = from >= plain && from < bold;
    let at = from;
    const pieces = breakWord(word);
    pieces.forEach((piece, index) => {
      // A broken word gets a hyphen at the end of the line.
      const w = textWidth(piece + (index < pieces.length - 1 ? "-" : ""), size, heavy);
      const space = used && !index ? textWidth(" ", size, heavy) : 0;
      const last = wordIndex === words.length - 1 && index === pieces.length - 1;
      if (used + space + w <= width - 0.5 - (last ? 0 : lineBreak * size)) {
        used += space + w;
      } else {
        if (used) {
          if (index) out[at - 1] += "-\n";
          else out[at - 1] = "\n";
        }
        used = w;
      }
      at += piece.length;
    });
    from += word.length + 1;
  });
  return out;
}

/** How many lines a text takes in a column of this width when the PDF library breaks it. */
export const lineCount = (text: string, size: number, width: number, bold = 0, plain = 0) =>
  breakLines(text, size, width, bold, plain, 0).join("").split("\n").length;

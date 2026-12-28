/** A place in the report that the contents and the reader's side list lead to. */
export type Mark = { id: string; name: string; /** Under which one it stands in the side list. */ under?: string };

/** A strip of known height: a table row, a heading, a gap. */
export type Row<N = unknown> = {
  h: number;
  node: N;
  /** What stands above the first of these rows and is said again on every page: the headings of a table, the name of a month. */
  head?: Row<N>;
  /** Part of what is drawn with an outline. */
  box?: boolean;
  mark?: Mark;
};

export type Section<N = unknown> = {
  title?: Row<N>;
  /** Heading used when the section goes on in the next column or page. */
  again?: Row<N>;
  rows: Row<N>[];
  /** Totals: never left alone, at least two rows stay with it. */
  foot?: Row<N>;
  /** Never cut, unless it is taller than a whole page; a number: or unless more than this would stay empty without it. */
  keep?: boolean | number;
};

export type Region<N = unknown> = { rows: Row<N>[]; used: number };

/** Space between two sections. */
export const GAP = 12;
const MIN_ROWS = 4;
/** With the total of what should have stayed whole. */
const KEPT_ROWS = 6;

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

type Fill = {
  /** Space between two sections. */
  gap?: number;
  /** A later section that fits takes the room left; never before the first one, which is what the others belong to. */
  fillGaps?: boolean;
  /** This many regions stand beside each other on a page. */
  beside?: number;
};

/** Fills regions until all is placed, or until `most` of them are full; gives what is left then. */
function fill<N>(sections: Section<N>[], heightOf: (region: number) => number, { gap = GAP, fillGaps = false, beside = 1 }: Fill, most = Infinity) {
  const queue = [...sections];
  const regions: Region<N>[] = [{ rows: [], used: 0 }];
  const put = (rows: Row<N>[]) => {
    const region = regions[regions.length - 1];
    if (region.used) {
      region.rows.push({ h: gap, node: null as N });
      region.used += gap;
    }
    region.rows.push(...rows);
    region.used += sum(rows);
  };
  const next = () => regions.push({ rows: [], used: 0 });

  while (queue.length && regions.length <= most) {
    const index = regions.length - 1;
    const { used } = regions[index];
    const room = heightOf(index) - used - (used ? gap : 0);
    const section = queue[0];
    const height = sectionHeight(section);
    // Another region of any later size may be taller than this one.
    const taller = Math.max(heightOf(index + 1), heightOf(index + beside));
    const fresh = !used && taller <= heightOf(index);
    // Only its total is left: that goes in, also where no region is high enough for it.
    if (height <= room || (fresh && !section.rows.length)) {
      put(drawn(section));
      queue.shift();
      continue;
    }
    if (section.keep && height <= taller && (section.keep === true || room < section.keep)) {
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
    if (section.foot) count = Math.min(count, Math.max(0, section.rows.length - (typeof section.keep === "number" ? KEPT_ROWS : 2)));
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
  return { regions: regions.slice(0, most === Infinity ? undefined : most), rest: queue };
}

/**
 * Puts sections one after another into regions (pages, or columns of pages) of
 * the given heights. A `keep` section that does not fit goes to the next region
 * whole.
 */
export const fillRegions = <N>(sections: Section<N>[], heightOf: (region: number) => number, how: Fill = {}): Region<N>[] => fill(sections, heightOf, how).regions;

export type ColumnPage<N = unknown> = { columns: Region<N>[]; height: number };

/**
 * Newspaper columns: down the first, then the next, then the next page. `first`
 * is the room left on the page already begun. The last page's columns are made
 * about equal, so what follows can start right below them.
 */
export function fillColumns<N>(sections: Section<N>[], first: number, page: number, { count = 2, gap = GAP }: { count?: number; gap?: number } = {}): ColumnPage<N>[] {
  if (!sections.length) return [];
  const how = { gap, beside: count };
  const height = (region: number) => (region < count ? first : page);
  const all = fill(sections, height, how).regions;
  const pages = Math.ceil(all.length / count);
  const before = (pages - 1) * count;
  // Only the last page is tried again, at every height until all of it goes in.
  const { regions, rest } = before ? fill(sections, height, how, before) : { regions: [], rest: sections };
  const most = height(before);
  let last = all.slice(before);
  // What is to stay whole is not cut only to make the columns equal.
  const whole = Math.max(0, ...rest.filter((section) => section.keep).map(sectionHeight).filter((h) => h <= most));
  for (let size = Math.max(60, whole); size < most; size += 6) {
    const tried = fill(rest, () => size, how).regions;
    if (tried.length <= count && tried.every((region) => region.used <= size)) {
      last = tried;
      break;
    }
  }
  const every = [...regions, ...last];
  const empty: Region<N> = { rows: [], used: 0 };
  return Array.from({ length: pages }, (_, i) => {
    const columns = Array.from({ length: count }, (__, at) => every[i * count + at] ?? empty);
    return { columns, height: Math.max(...columns.map((column) => column.used)) };
  });
}

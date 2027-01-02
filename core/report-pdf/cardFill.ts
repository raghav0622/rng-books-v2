import { Region, Row, sum } from "./pageFill";

/** A heading with its rows, all as wide as one of two columns. Without rows it is a line over the whole width. */
export type Card<N = unknown> = { title: Row<N>; again: Row<N>; rows: Row<N>[]; /** The name of a group: it stays on one page with the card after it. */ leads?: boolean; /** A group of one head: it has the whole width, so it never seems to be of the group beside it. */ alone?: boolean };

/** Its three headings are of one height. */
export type CardSection<N = unknown> = {
  title: Row<N>;
  /** Heading when the section begins at the top of a page. */
  onTop: Row<N>;
  /** Heading of the pages after that. */
  again: Row<N>;
  cards: Card<N>[];
  /** In place of `again`, and as high, on a page that begins with this card: it can say which group goes on. */
  againWith?: (card: number) => Row<N>;
  foot: Row<N>;
};

export type CardDrawing<N> = {
  /** Cards one under another in two columns. */
  beside: (left: Row<N>[], right: Row<N>[]) => N;
  /** One card over the whole width, its rows in two columns. */
  wide: (title: Row<N>, left: Row<N>[], right: Row<N>[]) => N;
};

/** Space between two cards. */
export const CARD_GAP = 7;
/** Two columns are the rule. A card this long goes over the whole width when that saves a little paper, a shorter one only when it saves a lot. */
const LONG = 10;
const wideCost = (rows: number) => (!rows ? 0 : rows < LONG ? 60 : 12);
/** A card that goes on over the page begins with at least this many of its rows, and ends with this many. */
const CUT_ROWS = 12;
const CUT_END = 6;
/** Cutting a card that would fit on a page is worth it only when it saves more paper than this. */
const CUT_COST = 90;
/** So much empty paper at the end of a page is worth changing the order for, or carrying a long card on. */
const LOOSE = 130;
/** Dearer than any number of pages a report can have: only where there is no other way. */
const LEFT_ALONE = 1e9;

/** How many of the rows stand in the left column when both are to be about equal. */
function halfway(rows: Row[]) {
  const all = sum(rows);
  let at = 0;
  let left = 0;
  while (at < rows.length && left < all - left) left += rows[at++].h;
  // One row fewer only if that is really shorter, not by a rounding of the heights.
  return at > 1 && all - left + rows[at - 1].h < left - 0.1 ? at - 1 : at;
}

/**
 * Puts cards on pages in their order: down the left column, then down the right,
 * or one card over the whole width where that takes less paper. A card is cut
 * only where it is taller than a page, or long and would leave much of one
 * empty; else that room goes to a later card that fits. `first` is the room left
 * on the page already begun; its region stays empty when nothing fits there.
 */
export function fillCards<N>(section: CardSection<N>, first: number, page: number, draw: CardDrawing<N>): Region<N>[] {
  const { title, again, foot } = section;
  type Band = { page: number; h: number; node: () => N };
  type Spot = {
    page: number;
    y: number;
    cost: number;
    /** How many cards are placed so far. */
    done: number;
    /** This page has its two columns; a second pair below them would only confuse the order. */
    columns: boolean;
    bands: Band[];
    before?: Spot;
  };
  const start: Spot = { page: 0, y: 0, cost: 0, done: 0, columns: false, bands: [] };
  const gap = (): Row<N> => ({ h: CARD_GAP, node: null as N });
  const heightOf = (at: number) => (at ? page : first);
  const after = (last: boolean) => (last ? CARD_GAP + foot.h : 0);
  /** Below what is there already, else on the next page under its heading. */
  const places = (spot: Spot) => [
    { page: spot.page, top: spot === start ? title.h : spot.y + CARD_GAP },
    { page: spot.page + 1, top: spot === start ? title.h : again.h },
  ];
  const fits = (where: { page: number; top: number }, h: number) => where.top + h <= heightOf(where.page);
  const wide = (heading: Row<N>, rows: Row<N>[], at: number, on: number): Band => {
    const left = rows.slice(0, at);
    const right = rows.slice(at);
    return { page: on, h: heading.h + Math.max(sum(left), sum(right)), node: () => draw.wide(heading, left, right) };
  };

  /** A card that goes on from page to page. */
  const cut = (spot: Spot, card: Card<N>, last: boolean) => {
    const bands: Band[] = [];
    const [here, next] = places(spot);
    let where = here;
    let heading = card.title;
    let rows = card.rows;
    for (;;) {
      const room = heightOf(where.page) - where.top - heading.h;
      const fill = (from: number) => {
        let at = from;
        for (let used = 0; at < rows.length && used + rows[at].h <= room; at += 1) used += rows[at].h;
        return at;
      };
      const half = fill(0);
      let count = fill(half);
      const band = wide(heading, rows, halfway(rows), where.page);
      if (fits(where, band.h + after(last))) return { bands: [...bands, band], page: where.page, y: where.top + band.h };
      // Some rows always stand with the total, and never only one or two on a page.
      count = Math.max(1, Math.min(count, rows.length - CUT_END));
      if (where === here && count < CUT_ROWS) {
        where = next;
        continue;
      }
      bands.push(wide(heading, rows.slice(0, count), Math.min(half, count), where.page));
      rows = rows.slice(count);
      heading = card.again;
      where = { page: where.page + 1, top: again.h };
    }
  };

  const arrange = (cards: Card<N>[], carry: boolean): Spot => {
    /** The heights of the first n cards, each with the gap after it. */
    const until = [0];
    cards.forEach((card, i) => until.push(until[i] + card.title.h + sum(card.rows) + CARD_GAP));
    const stack = (from: number, to: number) => until[to] - until[from] - CARD_GAP;
    const column = (from: number, to: number) => cards.slice(from, to).flatMap((card, i) => [...(i ? [gap()] : []), card.title, ...card.rows]);

    /** The best way to end after the first n cards: once where two columns may follow on the page, once where not. */
    const best: Spot[][] = Array.from({ length: cards.length + 1 }, () => []);
    best[0].push(start);
    const offer = (done: number, before: Spot, end: { page: number; y: number }, bands: Band[], beside: boolean, more = 0) => {
      const rows = cards[done - 1].rows.length;
      const extra = before.cost - before.page * 1e5 - before.y + (beside ? 0 : wideCost(rows)) + more;
      // A long card over the whole width divides the page, a short one does not.
      const columns = beside || (before.columns && end.page === before.page && rows > 0 && rows < LONG);
      const spot: Spot = { ...end, cost: end.page * 1e5 + end.y + extra, done, columns, bands, before };
      const at = best[done].findIndex((s) => s.columns === columns);
      if (at < 0) best[done].push(spot);
      else if (spot.cost < best[done][at].cost) best[done][at] = spot;
    };
    cards.forEach((card, i) =>
      best[i].forEach((spot) => {
        const last = i + 1 === cards.length;
        const band = wide(card.title, card.rows, halfway(card.rows), 0);
        const next = card.leads ? cards[i + 1] : undefined;
        // With a group's name goes the whole next card, or the beginning of one that goes on over the page.
        const begun = next && next.title.h + Math.max(sum(next.rows.slice(0, CUT_ROWS / 2)), sum(next.rows.slice(CUT_ROWS / 2, CUT_ROWS)));
        const whole = next && wide(next.title, next.rows, halfway(next.rows), 0).h;
        const canCut = next && (carry || whole! > page) && next.rows.length >= CUT_ROWS + CUT_END;
        const withNext = next ? CARD_GAP + (canCut ? Math.min(whole!, begun!) : whole!) + after(i + 2 === cards.length) : 0;
        const where = places(spot).find((place) => fits(place, band.h + withNext + after(last))) ?? places(spot).find((place) => fits(place, band.h + after(last)));
        const alone = (page: number) => (cards[i - 1]?.leads && page > spot.page ? LEFT_ALONE : 0);
        if (where) offer(i + 1, spot, { page: where.page, y: where.top + band.h }, [{ ...band, page: where.page }], false, alone(where.page));
        const loose = carry && !!where && where.page > spot.page && heightOf(spot.page) - spot.y > LOOSE && card.rows.length >= CUT_ROWS + CUT_END;
        if (!where || loose) {
          const { bands, ...end } = cut(spot, card, last);
          if (!where || bands.length > 1) offer(i + 1, spot, end, bands, false, (where ? CUT_COST : 0) + alone(bands[0].page));
        }
        for (let to = i + 2; card.rows.length && !card.alone && to <= cards.length && cards[to - 1].rows.length && !cards[to - 1].alone; to += 1) {
          let at = i + 1;
          const height = (split: number) => Math.max(stack(i, split), stack(split, to));
          for (let split = i + 2; split < to; split += 1) if (height(split) <= height(at)) at = split;
          const h = height(at);
          if (h > page) break;
          const place = places(spot).slice(spot.columns ? 1 : 0).find((p) => fits(p, h + after(to === cards.length)));
          if (place) offer(to, spot, { page: place.page, y: place.top + h }, [{ page: place.page, h, node: () => draw.beside(column(i, at), column(at, to)) }], true, alone(place.page));
        }
      })
    );
    return best[cards.length].reduce((a, b) => (b.cost < a.cost ? b : a));
  };
  const steps = (end: Spot) => {
    const all: Spot[] = [];
    for (let spot: Spot | undefined = end; spot; spot = spot.before) all.unshift(spot);
    return all;
  };

  /** The last that stands on a page, where much of it is empty. */
  const loose = (end: Spot, at: number) => {
    const onPage = steps(end).filter((spot) => spot.page === at).pop();
    return onPage?.done && heightOf(at) - onPage.y > LOOSE ? onPage : undefined;
  };
  const settle = (carry: boolean) => {
    let { cards } = section;
    let end = arrange(cards, carry);
    for (let at = 0; at < end.page; ) {
      const onPage = loose(end, at);
      let better: { cards: Card<N>[]; end: Spot } | undefined;
      // A card does not go before the name of the group that comes next.
      if (onPage && !cards[onPage.done]?.leads) {
        const { done } = onPage;
        for (let from = done + 1; from < Math.min(cards.length, done + 13); from += 1) {
          // A line without rows (the closing balance) keeps its place.
          if (!cards[from].rows.length || cards[from].alone) break;
          const order = [...cards.slice(0, done), cards[from], ...cards.slice(done, from), ...cards.slice(from + 1)];
          const tried = arrange(order, carry);
          if (tried.cost < (better?.end.cost ?? end.cost - LOOSE / 2)) better = { cards: order, end: tried };
        }
      }
      if (better) ({ cards, end } = better);
      else at += 1;
    }
    return end;
  };

  let end = settle(false);
  // Whole cards read best; where they still leave much paper empty, long ones go on over the page.
  const unused = end.page > 0 && first > LOOSE && !steps(end).some((spot) => spot.done && spot.page === 0);
  if (unused || Array.from({ length: end.page }, (_, at) => at).some((at) => loose(end, at))) {
    const carried = settle(true);
    if (carried.cost < end.cost - LOOSE || (unused && carried.page <= end.page)) end = carried;
  }

  const regions: Region<N>[] = Array.from({ length: end.page + 1 }, () => ({ rows: [], used: 0 }));
  const put = (region: Region<N>, ...rows: Row<N>[]) => {
    region.rows.push(...rows);
    region.used += sum(rows);
  };
  steps(end).flatMap((spot) => spot.bands.map((band) => ({ band, from: spot.before?.done ?? 0 }))).forEach(({ band, from }, i) => {
    const region = regions[band.page];
    const heading = i ? section.againWith?.(from) ?? again : band.page || first >= page ? section.onTop : title;
    put(region, region.rows.length ? gap() : heading, { h: band.h, node: band.node() });
  });
  put(regions[regions.length - 1], gap(), foot);
  return regions;
}

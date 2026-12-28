/** Pinterest's way: each card, in order, goes under the column that is shortest so far. */
export function masonry<T>(items: T[], columns: number, heightOf: (item: T) => number): T[][] {
  const out = Array.from({ length: Math.max(1, columns) }, () => ({ height: 0, items: [] as T[] }));
  items.forEach((item) => {
    const shortest = out.reduce((best, column) => (column.height < best.height ? column : best));
    shortest.items.push(item);
    shortest.height += heightOf(item);
  });
  return out.map((column) => column.items);
}

/**
 * The same, but a card stays in the column it was put in once: when one grows
 * or goes, the others are not sent about. `places` keeps that from one drawing
 * to the next, for one number of columns.
 */
export function settle<T extends { id: string; height: number }>(items: T[], columns: number, places: Map<string, number>): T[][] {
  const out = Array.from({ length: Math.max(1, columns) }, () => ({ height: 0, items: [] as T[] }));
  const known = (item: T) => {
    const at = places.get(item.id);
    return at !== undefined && at < out.length ? at : undefined;
  };
  items.forEach((item) => {
    const at = known(item);
    if (at !== undefined) out[at].height += item.height;
  });
  items.forEach((item) => {
    const at = known(item) ?? out.reduce((best, column, index) => (column.height < out[best].height ? index : best), 0);
    if (known(item) === undefined) out[at].height += item.height;
    places.set(item.id, at);
    out[at].items.push(item);
  });
  return out.map((column) => column.items);
}

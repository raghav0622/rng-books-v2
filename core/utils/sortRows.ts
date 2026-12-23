export type SortDir = "asc" | "desc";
export type SortState<K extends string> = { key: K; dir: SortDir };

/**
 * Sorts a copy of rows by one column. Text compares A–Z ignoring case,
 * numbers by size; empty values go last either way. Ties keep their order.
 */
export function sortRows<T, K extends string>(
  rows: T[],
  sort: SortState<K>,
  value: (row: T, key: K) => string | number | null | undefined
): T[] {
  const sign = sort.dir === "asc" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, v: value(row, sort.key) }))
    .sort((a, b) => {
      const empty = (v: unknown) => v === null || v === undefined || v === "";
      if (empty(a.v) || empty(b.v)) {
        if (empty(a.v) && empty(b.v)) return a.index - b.index;
        return empty(a.v) ? 1 : -1;
      }
      const diff =
        typeof a.v === "number" && typeof b.v === "number"
          ? a.v - b.v
          : String(a.v).localeCompare(String(b.v), "en-IN", { sensitivity: "base", numeric: true });
      return diff ? diff * sign : a.index - b.index;
    })
    .map((item) => item.row);
}

/** Next state when a column heading is pressed: same column flips, a new one starts. */
export function nextSort<K extends string>(current: SortState<K>, key: K, firstDir: SortDir = "asc"): SortState<K> {
  if (current.key === key) return { key, dir: current.dir === "asc" ? "desc" : "asc" };
  return { key, dir: firstDir };
}

export type Spot = { left: number; right: number; top: number };
export type Arrow = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

const sameLine = (a?: Spot, b?: Spot) => !!a && !!b && Math.abs(a.top - b.top) < 2;
const middle = (spot: Spot) => (spot.left + spot.right) / 2;

/**
 * Where an arrow key leads from the one with the number `at`, when these stand
 * in lines, one or more beside each other. Null where the key means nothing.
 */
export function stepTo(spots: Spot[], at: number, key: Arrow): number | null {
  const here = spots[at];
  const by = key === "ArrowDown" || key === "ArrowRight" ? 1 : -1;
  if (key === "ArrowLeft" || key === "ArrowRight") {
    if (!sameLine(here, spots[at - 1]) && !sameLine(here, spots[at + 1])) return null;
    return Math.min(spots.length - 1, Math.max(0, at + by));
  }
  let next = at + by;
  while (sameLine(here, spots[next])) next += by;
  if (!spots[next]) return at;
  const line = spots[next];
  let nearest = next;
  const away = (index: number) => Math.abs(middle(spots[index]) - middle(here));
  for (; sameLine(line, spots[next]); next += by) {
    const nearer = away(next) - away(nearest);
    if (nearer < 0 || (nearer === 0 && next < nearest)) nearest = next;
  }
  return nearest;
}

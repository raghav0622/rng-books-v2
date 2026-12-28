/** How many of these cards the first lines hold when they are put one after the other. */
export function fitIn(widths: number[], room: number, gap: number, lines: number): number {
  let line = 1;
  let used = 0;
  for (let at = 0; at < widths.length; at++) {
    const own = Math.min(widths[at], room);
    if (used && used + gap + own > room) {
      if (++line > lines) return at;
      used = 0;
    }
    used += (used ? gap : 0) + own;
  }
  return widths.length;
}

/** As few lines as these cards need, each about as full as the others: how many are in each. */
export function cardLines(widths: number[], room: number, gap: number): number[] {
  // The best way to put this card and all after it.
  const best: { lines: number; empty: number; count: number }[] = [];
  best[widths.length] = { lines: 0, empty: 0, count: 0 };
  for (let from = widths.length - 1; from >= 0; from--) {
    let used = -gap;
    for (let to = from; to < widths.length; to++) {
      used += gap + Math.min(widths[to], room);
      if (used > room) break;
      const rest = best[to + 1];
      const way = { lines: rest.lines + 1, empty: rest.empty + (room - used) ** 2, count: to - from + 1 };
      // Of two that are as good, the one with more in its first line.
      if (!best[from] || way.lines < best[from].lines || (way.lines === best[from].lines && way.empty <= best[from].empty)) best[from] = way;
    }
  }
  const lines: number[] = [];
  for (let at = 0; at < widths.length; at += best[at].count) lines.push(best[at].count);
  return lines;
}

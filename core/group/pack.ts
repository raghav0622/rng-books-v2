/** How high something is at a width: Infinity where it is too narrow to be read. */
export type HeightAt = (width: number) => number;
/** Blocks beside each other, the first of them the one with the number `from`. */
export type Line = { from: number; widths: number[]; height: number };

const MOST_IN_A_LINE = 8;
/** Room left empty in a block counts this many times as much as a higher page. */
const EMPTY = 2;

type Step = { width: number; height: number };

/** The widths at which it gets lower, narrowest first. Between two widths of one height there is none, so few of them have to be tried. */
function stepsOf(heightAt: HeightAt, room: number, step: number) {
  const steps: Step[] = [];
  const widthOf = (at: number) => Math.min(at * step, room);
  const between = (from: number, high: number, to: number, low: number) => {
    if (low >= high) return;
    if (to - from === 1) return void steps.push({ width: widthOf(to), height: low });
    const middle = (from + to) >> 1;
    const height = heightAt(widthOf(middle));
    between(from, high, middle, height);
    between(middle, height, to, low);
  };
  between(0, Infinity, Math.ceil(room / step), heightAt(room));
  return steps;
}

/** These beside each other: all start as narrow as they can be, then the highest gets more room for as long as there is any. */
function lineOf(blocks: Step[][], room: number) {
  let left = room;
  for (const steps of blocks) left -= steps.length ? steps[0].width : Infinity;
  if (left < 0) return null;
  const at = blocks.map(() => 0);
  let height: number;
  for (;;) {
    let highest = 0;
    for (let index = 1; index < blocks.length; index++) if (blocks[index][at[index]].height > blocks[highest][at[highest]].height) highest = index;
    const now = blocks[highest][at[highest]];
    const lower = blocks[highest][at[highest] + 1];
    height = now.height;
    if (!lower || lower.width - now.width > left) break;
    left -= lower.width - now.width;
    at[highest]++;
  }
  // None is wider than this height asks for. What is left over goes to all of them, the last takes the crumbs.
  const least = blocks.map((steps) => steps.find((one) => one.height <= height)!);
  const share = room / least.reduce((sum, one) => sum + one.width, 0);
  const widths = least.map((one) => Math.floor(one.width * share));
  widths[widths.length - 1] += room - widths.reduce((sum, width) => sum + width, 0);
  return { widths, height, empty: least.reduce((sum, one, index) => sum + (height - one.height) * widths[index], 0) };
}

/**
 * Puts blocks beside each other in lines, in their order: every line fills the
 * whole width, a block with more in it is wider, and all together are as low
 * as they can be without one of them standing half empty.
 */
export function packLines(blocks: HeightAt[], width: number, gap: number, step = 8): Line[] {
  const steps = blocks.map((heightAt) => stepsOf(heightAt, width, step));
  // The best way to put this block and all after it.
  const best: { cost: number; line?: Line }[] = [];
  best[blocks.length] = { cost: 0 };
  for (let from = blocks.length - 1; from >= 0; from--) {
    for (let count = 1; count <= Math.min(MOST_IN_A_LINE, blocks.length - from); count++) {
      const line = lineOf(steps.slice(from, from + count), width - gap * (count - 1)) ?? (count === 1 ? { widths: [width], height: 0, empty: 0 } : null);
      if (!line) break;
      const cost = line.height + gap + (EMPTY * line.empty) / width + best[from + count].cost;
      if (!best[from] || cost < best[from].cost) best[from] = { cost, line: { from, widths: line.widths, height: line.height } };
    }
  }
  const lines: Line[] = [];
  for (let line = best[0].line; line; line = best[line.from + line.widths.length].line) lines.push(line);
  return lines;
}

export const heightOfLines = (lines: Line[], gap: number) => lines.reduce((sum, line) => sum + line.height + gap, -gap);

/** What the left one of two walls gets of the width, so that the longer one ends as early as it can. */
export function shareWidth(left: HeightAt[], right: HeightAt[], width: number, gap: number) {
  const heights = (percent: number) => {
    const own = Math.round((width * percent) / 100);
    return [heightOfLines(packLines(left, own, gap), gap), heightOfLines(packLines(right, width - own, gap), gap)];
  };
  const even = heights(50);
  // The longer one gets more, step by step half as much, until they change places.
  let best = { percent: 50, height: Math.max(...even) - 4 };
  let [from, to] = even[0] > even[1] ? [50, 74] : [26, 50];
  while (to - from >= 2) {
    const percent = Math.round((from + to) / 2);
    const [a, b] = heights(percent);
    if (Math.max(a, b) < best.height) best = { percent, height: Math.max(a, b) };
    if (a > b) from = percent;
    else to = percent;
  }
  return best.percent / 100;
}

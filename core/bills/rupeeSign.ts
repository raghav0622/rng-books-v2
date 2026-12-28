/**
 * The picture reader does not know "₹" and takes it for a digit: "₹640" was read
 * as "3640". So the first sign of an amount is looked at here, and what follows
 * it is read once more without it (readPicture.ts).
 */

/** A piece of a picture, row by row: 0 is paper, 1 is ink. */
export type Sign = { width: number; height: number; ink: ArrayLike<number> };

const INK = 0.5;

/**
 * The leftmost sign of a word, cut to its ink, and which dots of the word are its
 * own: in bold print the next digit reaches under the bar of "₹".
 */
export function firstSign({ width, height, ink }: Sign): { sign: Sign; own: Uint8Array } | null {
  const own = new Uint8Array(width * height);
  const todo: number[] = [];
  for (let x = 0; x < width && !todo.length; x += 1)
    for (let y = 0; y < height; y += 1) if (ink[y * width + x] >= INK) todo.push(y * width + x);
  if (!todo.length) return null;
  // One dot is enough: the others of that edge belong to it, or to nothing.
  todo.splice(1);
  own[todo[0]] = 1;
  let [left, right, top, foot] = [width, 0, height, 0];
  while (todo.length) {
    const at = todo.pop()!;
    const x = at % width;
    const y = (at - x) / width;
    [left, right, top, foot] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(foot, y)];
    for (let dy = -1; dy <= 1; dy += 1)
      for (let dx = -1; dx <= 1; dx += 1) {
        const next = (y + dy) * width + x + dx;
        if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height || own[next] || ink[next] < INK) continue;
        own[next] = 1;
        todo.push(next);
      }
  }
  const cut: number[] = [];
  for (let y = top; y <= foot; y += 1) for (let x = left; x <= right; x += 1) cut.push(own[y * width + x] ? ink[y * width + x] : 0);
  return { own, sign: { width: right - left + 1, height: foot - top + 1, ink: cut } };
}

/**
 * "₹" has two bars across its upper half, one above the other, held together on
 * the right. No digit has: "5" comes near, but its two are held on the left.
 */
export function isRupeeSign({ width, height, ink }: Sign): boolean {
  if (width < 5 || height < 8 || width > 1.2 * height) return false;
  const filled = (y: number, from = 0, to = width) => {
    let count = 0;
    for (let x = from; x < to; x += 1) if (ink[y * width + x] >= INK) count += 1;
    return count / (to - from);
  };
  const third = Math.max(1, Math.floor(width / 3));
  let bars = 0;
  let onBar = false;
  let left = 0;
  let right = 0;
  for (let y = 0; y < Math.ceil(0.5 * height) && bars < 2; y += 1) {
    const part = filled(y);
    if (!onBar && part >= 0.78) {
      onBar = true;
      bars += 1;
      if (bars === 1 && y > 0.12 * height) return false;
    } else if (onBar && part < 0.66) onBar = false;
    if (bars === 1 && !onBar) {
      left += filled(y, 0, third);
      right += filled(y, width - third - 1);
    }
  }
  return bars === 2 && right > left;
}

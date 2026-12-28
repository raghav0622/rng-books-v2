/** Puts things beside each other, at most so many in a line: every line is full, and none has two more than another. */
export function evenLines<T>(items: T[], most: number): T[][] {
  const count = Math.ceil(items.length / Math.max(1, most));
  const least = Math.floor(items.length / count);
  const longer = items.length % count;
  let from = 0;
  return Array.from({ length: count }, (_, line) => items.slice(from, (from += least + (line < longer ? 1 : 0))));
}

export const addLines = <Line>(lines: Line[], count: number, make: () => Line): Line[] => [...lines, ...Array.from({ length: count }, make)];

/** At least so many lines, and always half as many empty ones below the last that is used: there is no end to run into. */
export function withEmptyLines<Line>(lines: Line[], least: number, isUsed: (line: Line) => boolean, make: () => Line): Line[] {
  let empty = 0;
  while (empty < lines.length && !isUsed(lines[lines.length - 1 - empty])) empty += 1;
  const missing = Math.max(least - lines.length, lines.length > empty ? Math.max(1, Math.floor(least / 2)) - empty : 0);
  return missing > 0 ? addLines(lines, missing, make) : lines;
}

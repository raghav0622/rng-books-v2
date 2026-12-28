const NAMES: [size: number, name: string][] = [[1e7, "Cr"], [1e5, "L"], [1e3, "K"]];

/** A sum where there is little room: 72.1K, 1.5L, 1.23Cr. Three figures at the most, and not which side it is on. */
export function shortSum(value: number) {
  const sum = Math.round(Math.abs(value));
  for (const [size, name] of NAMES) {
    const part = Number((sum / size).toPrecision(3));
    if (part >= 1) return part.toLocaleString("en-IN") + name;
  }
  return String(sum);
}

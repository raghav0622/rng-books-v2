/** One display order for the whole app: groups first, then books, each A–Z. */
const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

export function byName(a: { name?: string }, b: { name?: string }) {
  return collator.compare(a.name ?? "", b.name ?? "");
}

export function alphabetical<T extends { name?: string }>(items: T[]): T[] {
  return [...items].sort(byName);
}

export function groupsThenBooks<T extends { name?: string; recordType?: string }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => (a.recordType === "group" ? 0 : 1) - (b.recordType === "group" ? 0 : 1) || byName(a, b)
  );
}

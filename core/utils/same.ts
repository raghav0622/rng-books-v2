/** Without empty fields and with the others in one order. */
const plain = (value: unknown): unknown =>
  value instanceof Date || value === null || typeof value !== "object" ? value
  : Array.isArray(value) ? value.map(plain)
  : Object.fromEntries(Object.entries(value).filter(([, item]) => item != null).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, item]) => [key, plain(item)]));

/** The same but for the order of the fields and for empty ones. */
export const same = (a: unknown, b: unknown) => a === b || JSON.stringify(plain(a)) === JSON.stringify(plain(b));

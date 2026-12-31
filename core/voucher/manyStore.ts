import { type ManyLine, packLines, unpackLines } from "./manyEntries";

/** Entries typed in one go that are not saved yet: they stay on the device, so closing the window loses nothing. */
const PREFIX = "rng-books:many:";
const keyOf = (fyId: string, bookId: string | null) => `${PREFIX}${fyId}:${bookId ?? "all"}`;

export function keptLines(fyId: string, bookId: string | null): ManyLine[] | null {
  try {
    return unpackLines(localStorage.getItem(keyOf(fyId, bookId)));
  } catch {
    return null;
  }
}

export function keepLines(fyId: string, bookId: string | null, lines: ManyLine[]) {
  const text = packLines(lines);
  try {
    if (text) localStorage.setItem(keyOf(fyId, bookId), text);
    else localStorage.removeItem(keyOf(fyId, bookId));
  } catch {}
}

/** Logged out, or the year is deleted: they leave the device too. */
export function forgetLines(fyId = "") {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX + fyId))
      .forEach((key) => localStorage.removeItem(key));
  } catch {}
}

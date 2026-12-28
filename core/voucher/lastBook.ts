/** The last book used in each year, kept on the device: a phone closes the app often. */
const lastBooks = new Map<string, string>();
const lastBookKey = (fyId: string) => "rng-books:last-book:" + fyId;
export function lastEntryBookId(fyId: string): string | undefined {
  try {
    return lastBooks.get(fyId) ?? localStorage.getItem(lastBookKey(fyId)) ?? undefined;
  } catch {
    return undefined;
  }
}
export function rememberBook(fyId: string, bookId: string) {
  lastBooks.set(fyId, bookId);
  try {
    localStorage.setItem(lastBookKey(fyId), bookId);
  } catch {}
}

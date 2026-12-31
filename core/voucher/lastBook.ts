import dayjs from "dayjs";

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

/** The last date used, for as long as it is the same day: the next entry usually follows it. */
const lastUsed: { date?: Date; on?: string } = {};
const today = () => dayjs().format("YYYY-MM-DD");
export const recentDate = () => (lastUsed.on === today() ? lastUsed.date : undefined);
export function rememberDate(date: Date) {
  lastUsed.date = date;
  lastUsed.on = today();
}

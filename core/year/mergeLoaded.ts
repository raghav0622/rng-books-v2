import type { YearData } from "./types";
import { withHistory } from "./history";

/**
 * Adds what `loaded` has read to `latest`, keeping everything `latest` already
 * holds. Reading takes time and an entry may be saved meanwhile: putting the
 * read copy in place of the year would wipe that entry off the screen. Lines
 * another window has changed since (their stamp is not the book's) are replaced.
 */
export function mergeLoaded(latest: YearData, loaded: YearData): YearData {
  const entries = { ...latest.entries };
  const entriesLoaded = { ...latest.entriesLoaded };
  const entriesStamp = { ...latest.entriesStamp };
  Object.keys(loaded.entriesLoaded).forEach((id) => {
    if (!loaded.entriesLoaded[id]) return;
    // The book may have been deleted while its entries were being read.
    const book = latest.accounts[id] ?? latest.ledgers[id];
    if (!book) return;
    if (entriesLoaded[id] && entriesStamp[id] === book.entriesStamp) return;
    entries[id] = loaded.entries[id] ?? [];
    entriesLoaded[id] = true;
    entriesStamp[id] = loaded.entriesStamp?.[id];
  });

  const transactionsLoaded = latest.transactionsLoaded || loaded.transactionsLoaded;
  if (latest.vouchersLoaded) {
    return { ...latest, entries, entriesLoaded, entriesStamp, transactionsLoaded };
  }
  const known = new Set(latest.header.transactionIds);
  const vouchers = { ...latest.vouchers };
  const unread = { ...latest.unread };
  Object.keys(loaded.vouchers).forEach((id) => {
    if (!vouchers[id]) {
      if (known.has(id)) vouchers[id] = loaded.vouchers[id];
    } else if (unread[id] && !loaded.unread?.[id]) {
      vouchers[id] = withHistory(vouchers[id], loaded.vouchers[id].history);
      delete unread[id];
    }
  });
  return { ...latest, entries, entriesLoaded, entriesStamp, vouchers, unread, vouchersLoaded: loaded.vouchersLoaded, transactionsLoaded };
}

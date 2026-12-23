import type { YearData } from "./types";

/**
 * Adds what `loaded` has read to `latest`, keeping everything `latest` already
 * holds. Reading takes time and an entry may be saved meanwhile: putting the
 * read copy in place of the year would wipe that entry off the screen.
 */
export function mergeLoaded(latest: YearData, loaded: YearData): YearData {
  const entries = { ...latest.entries };
  const entriesLoaded = { ...latest.entriesLoaded };
  Object.keys(loaded.entriesLoaded).forEach((id) => {
    if (!loaded.entriesLoaded[id] || entriesLoaded[id]) return;
    // The book may have been deleted while its entries were being read.
    if (!latest.accounts[id] && !latest.ledgers[id]) return;
    entries[id] = loaded.entries[id] ?? [];
    entriesLoaded[id] = true;
  });

  if (latest.vouchersLoaded) {
    return { ...latest, entries, entriesLoaded };
  }
  const known = new Set(latest.header.transactionIds);
  const vouchers = { ...latest.vouchers };
  Object.keys(loaded.vouchers).forEach((id) => {
    if (!vouchers[id] && known.has(id)) vouchers[id] = loaded.vouchers[id];
  });
  return { ...latest, entries, entriesLoaded, vouchers, vouchersLoaded: loaded.vouchersLoaded };
}

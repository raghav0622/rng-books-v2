/** Where the service worker leaves files shared from another app (core/pwa/sw.js). */
const SHARED = "rng-shared";
/** What was shared and never used does not turn up in an entry much later. */
const TOO_OLD = 60 * 60 * 1000;

/** The files shared to RNG Books, once: they are not kept after this. */
export async function takeSharedFiles(): Promise<File[]> {
  try {
    const box = await caches.open(SHARED);
    const files: File[] = [];
    for (const at of await box.keys()) {
      const kept = await box.match(at);
      await box.delete(at);
      if (!kept || Date.now() - Number(kept.headers.get("x-at")) > TOO_OLD) continue;
      const name = decodeURIComponent(kept.headers.get("x-name") ?? "");
      files.push(new File([await kept.blob()], name, { type: kept.headers.get("content-type") ?? "" }));
    }
    return files;
  } catch {
    return [];
  }
}

/**
 * "Screenshot_20261224-101530.jpg" was made on 24 December: the day of a payment
 * shared later from the gallery. Null when the name has no day, or one to come.
 */
export function dayInName(name: string, now = new Date()): Date | null {
  // The time may follow at once (20261224101530); a longer number is not a day.
  const found = /(?<!\d)(20\d\d)([-_.]?)(\d\d)\2(\d\d)(?=\D|$|\d{6}(?!\d))/.exec(name);
  if (!found) return null;
  const [year, month, day] = [found[1], found[3], found[4]].map(Number);
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day && date <= now ? date : null;
}

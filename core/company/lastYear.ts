const KEY = "rng-books:last-year";

/** The financial year opened last on this device, for "Continue" on the companies page. */
export function readLastYear(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveLastYear(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {}
}

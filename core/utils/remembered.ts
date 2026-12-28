/** Small things a form remembers on this device, such as the last rate typed. */
export function remembered<T extends object>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

export function remember(key: string, value: object) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Full or not allowed: then it is typed again next time.
  }
}

import type { DeviceDb } from "@/core/device/deviceDb";

/** The device's store in memory: what is kept is a copy, as in the browser. */
export class MemoryDevice implements DeviceDb {
  kept = new Map<string, unknown>();
  writes: string[][] = [];
  broken = false;
  /** How often it was told that it holds something that is nowhere else. */
  asked = 0;
  keep() {
    this.asked += 1;
  }
  async read(names: string[]) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    const found = new Map<string, unknown>();
    if (this.broken) return found;
    Array.from(this.kept.keys()).sort().forEach((key) => {
      if (names.some((name) => (name.endsWith("/") ? key.startsWith(name) : key === name))) found.set(key, structuredClone(this.kept.get(key)));
    });
    return found;
  }
  async write(put: [string, unknown][], drop: string[] = []) {
    // The copy is taken at once; the browser does the same.
    const copies = put.map(([key, value]) => [key, structuredClone(value)] as const);
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (this.broken) return false;
    drop.forEach((name) => Array.from(this.kept.keys()).forEach((key) => (name.endsWith("/") ? key.startsWith(name) : key === name) && this.kept.delete(key)));
    copies.forEach(([key, value]) => this.kept.set(key, value));
    this.writes.push([...copies.map(([key]) => key), ...drop.map((key) => "-" + key)]);
    return true;
  }
  async clear() {
    this.kept.clear();
  }
}

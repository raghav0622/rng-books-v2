/**
 * What this device keeps of the books, in the browser's own store (IndexedDB).
 * Without one (a private window of an old browser) nothing is kept, and the
 * app reads from the server as it always could.
 */
export interface DeviceDb {
  /** Everything under these names, read together: "rows/y1/" is all that begins so, "user" that one. */
  read(names: string[]): Promise<Map<string, unknown>>;
  /** All of it or nothing. False when it could not be kept. */
  write(put: [string, unknown][], drop?: string[]): Promise<boolean>;
  /** Something waits here that is nowhere else: the browser must not clear this store to make room. */
  keep(): void;
  clear(): Promise<void>;
}

const NAME = "rng-books-device";
const STORE = "kept";

let opening: Promise<IDBDatabase | null> | null = null;
let asked = false;

function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise<IDBDatabase | null>((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    try {
      const request = indexedDB.open(NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => {
        const db = request.result;
        const again = () => {
          opening = null;
        };
        db.onversionchange = () => {
          db.close();
          again();
        };
        db.onclose = again;
        resolve(db);
      };
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

const under = (name: string) => (name.endsWith("/") ? IDBKeyRange.bound(name, name + "\uffff") : IDBKeyRange.only(name));

export const deviceDb: DeviceDb = {
  async read(names) {
    const found = new Map<string, unknown>();
    const db = await open();
    if (!db) return found;
    return new Promise((resolve) => {
      try {
        const store = db.transaction(STORE).objectStore(STORE);
        const parts = names.map((name) => ({ keys: store.getAllKeys(under(name)), values: store.getAll(under(name)) }));
        store.transaction.oncomplete = () => {
          parts.forEach(({ keys, values }) => keys.result.forEach((key, i) => found.set(String(key), values.result[i])));
          resolve(found);
        };
        store.transaction.onabort = store.transaction.onerror = () => resolve(new Map());
      } catch {
        resolve(found);
      }
    });
  },

  async write(put, drop = []) {
    const db = await open();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const store = db.transaction(STORE, "readwrite").objectStore(STORE);
        drop.forEach((name) => store.delete(under(name)));
        put.forEach(([name, value]) => store.put(value, name));
        store.transaction.oncomplete = () => resolve(true);
        // The device is full, or the browser is closing.
        store.transaction.onabort = store.transaction.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  },

  keep() {
    if (asked || typeof navigator === "undefined") return;
    asked = true;
    // Chrome decides by itself, Firefox asks the person.
    void navigator.storage?.persist?.().catch(() => undefined);
  },

  async clear() {
    const db = await open();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const { transaction } = db.transaction(STORE, "readwrite").objectStore(STORE).clear();
      if (!transaction) return resolve();
      transaction.oncomplete = transaction.onabort = () => resolve();
    });
  },
};

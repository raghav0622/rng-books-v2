import { Timestamp } from "firebase/firestore";

/**
 * A made-up Firestore: one server, and devices that read, watch and write it.
 * Use it with
 *   vi.mock("firebase/firestore", async (original) => ({ ...(await original() as object), ...(await import("./helpers/fakeFirestore")).firestore }));
 * and give a FakeDevice where the app wants its `db`.
 */
type Data = Record<string, any>;
type Ref = { db: FakeDevice; path: string; id: string };
type Watcher = { device: FakeDevice; path: string; many: boolean; next: (snap: any) => void; error?: (error: Error) => void; last?: string };

const failure = (code: string) => Object.assign(new Error(code), { code });
/** What the server keeps: its own dates, and nothing shared with who wrote it. */
const stored = (value: any): any =>
  value instanceof Date ? Timestamp.fromDate(value)
  : value instanceof Timestamp ? value
  : Array.isArray(value) ? value.map(stored)
  : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, item]) => {
      if (item === undefined) throw failure("invalid-argument");
      return [key, stored(item)];
    }))
  : value;

export class FakeServer {
  docs = new Map<string, { data: Data; version: number }>();
  watchers = new Set<Watcher>();
  reads = 0;
  writes = 0;
  /** Gives an error code for a document it does not let write. */
  refuse: (path: string) => string | null = () => null;
  /** Runs after a commit is in, before the device hears of it. */
  committed: () => void = () => undefined;
  private clock = 0;

  put(path: string, data: Data | null, merge = false) {
    this.writes += 1;
    this.clock += 1;
    if (data === null) this.docs.delete(path);
    else this.docs.set(path, { data: stored(merge ? { ...this.docs.get(path)?.data, ...data } : data), version: this.clock });
  }
  under(path: string) {
    return Array.from(this.docs.keys()).filter((key) => key.startsWith(path + "/") && !key.slice(path.length + 1).includes("/")).sort();
  }
  tell() {
    this.watchers.forEach((watcher) => setTimeout(() => this.watchers.has(watcher) && watcher.device.online && this.send(watcher), 0));
  }
  send(watcher: Watcher) {
    const at = watcher.many ? this.under(watcher.path) : [watcher.path];
    const now = at.map((path) => `${path}@${this.docs.get(path)?.version ?? "-"}`).join();
    if (now === watcher.last) return;
    this.reads += watcher.last === undefined ? at.length : now.split(",").filter((one) => !watcher.last!.split(",").includes(one)).length;
    watcher.last = now;
    watcher.next(watcher.many ? this.list(at, this.docs, false) : this.one(watcher.path, this.docs, false));
  }
  one(path: string, from: Map<string, { data: Data; version: number }>, fromCache: boolean) {
    const found = from.get(path);
    return { id: path.split("/").pop()!, ref: { path }, exists: () => !!found, data: () => (found ? { ...found.data } : undefined), metadata: { fromCache, hasPendingWrites: false } };
  }
  list(paths: string[], from: Map<string, { data: Data; version: number }>, fromCache: boolean) {
    return { docs: paths.map((path) => this.one(path, from, fromCache)), metadata: { fromCache, hasPendingWrites: false } };
  }
}

export class FakeDevice {
  online = true;
  cache = new Map<string, { data: Data; version: number }>();
  /** Requests wait while this is set. */
  held: Promise<void> | null = null;
  constructor(public server: FakeServer) {}
  hold() {
    let release!: () => void;
    this.held = new Promise<void>((resolve) => (release = resolve));
    return () => {
      this.held = null;
      release();
    };
  }
  async reach() {
    await new Promise((resolve) => setTimeout(resolve, 1));
    if (this.held) await this.held;
    if (!this.online) throw failure("unavailable");
  }
}

const ref = (db: FakeDevice, parts: string[]): Ref => ({ db, path: parts.join("/"), id: parts.join("/").split("/").pop()! });
const read = async (at: Ref) => {
  await at.db.reach();
  at.db.server.reads += 1;
  const found = at.db.server.docs.get(at.path);
  if (found) at.db.cache.set(at.path, found);
  return at.db.server.one(at.path, at.db.server.docs, false);
};
const readList = async (at: Ref) => {
  await at.db.reach();
  const paths = at.db.server.under(at.path);
  at.db.server.reads += Math.max(1, paths.length);
  paths.forEach((path) => at.db.cache.set(path, at.db.server.docs.get(path)!));
  return at.db.server.list(paths, at.db.server.docs, false);
};
const cached = (at: Ref) => {
  if (!at.db.cache.has(at.path)) throw failure("unavailable");
  return at.db.server.one(at.path, at.db.cache, true);
};

export const firestore = {
  doc: (from: FakeDevice | Ref, ...path: string[]) => ("path" in from ? ref(from.db, [from.path, ...path]) : ref(from, path)),
  collection: (from: FakeDevice | Ref, ...path: string[]) => ("path" in from ? ref(from.db, [from.path, ...path]) : ref(from, path)),
  query: (from: Ref) => from,
  where: () => undefined,
  getDocFromServer: read,
  getDocsFromServer: readList,
  getDocFromCache: async (at: Ref) => cached(at),
  getDoc: (at: Ref) => read(at).catch(() => cached(at)),
  getDocs: (at: Ref) =>
    readList(at).catch(() => at.db.server.list(Array.from(at.db.cache.keys()).filter((key) => key.startsWith(at.path + "/")), at.db.cache, true)),
  onSnapshot: (at: Ref, ...rest: any[]) => {
    const [next, error] = typeof rest[0] === "function" ? rest : rest.slice(1);
    const { server } = at.db;
    const watcher: Watcher = { device: at.db, path: at.path, many: at.path.split("/").length % 2 === 1, next, error };
    server.watchers.add(watcher);
    if (at.db.cache.has(at.path)) setTimeout(() => server.watchers.has(watcher) && next(server.one(at.path, at.db.cache, true)), 0);
    void at.db.reach().then(() => server.watchers.has(watcher) && server.send(watcher), () => undefined);
    return () => server.watchers.delete(watcher);
  },
  writeBatch: (db: FakeDevice) => {
    const jobs: [string, Data | null, boolean][] = [];
    return {
      set: (at: Ref, data: Data, options?: { merge?: boolean }) => jobs.push([at.path, data, !!options?.merge]),
      update: (at: Ref, data: Data) => jobs.push([at.path, data, true]),
      delete: (at: Ref) => jobs.push([at.path, null, false]),
      commit: async () => {
        await db.reach();
        jobs.forEach(([path, data, merge]) => db.server.put(path, data, merge));
        db.server.tell();
      },
    };
  },
  runTransaction: async (db: FakeDevice, run: (tx: any) => Promise<any>) => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const seen = new Map<string, number | undefined>();
      const jobs: [string, Data | null, boolean][] = [];
      const tx = {
        get: async (at: Ref) => {
          const snap = await read(at);
          seen.set(at.path, db.server.docs.get(at.path)?.version);
          return snap;
        },
        set: (at: Ref, data: Data, options?: { merge?: boolean }) => void jobs.push([at.path, stored(data), !!options?.merge]),
        delete: (at: Ref) => void jobs.push([at.path, null, false]),
      };
      const result = await run(tx);
      if (!jobs.length) return result;
      await db.reach();
      if (Array.from(seen).some(([path, version]) => db.server.docs.get(path)?.version !== version)) continue;
      const no = jobs.map(([path]) => db.server.refuse(path)).find(Boolean);
      if (no) throw failure(no);
      jobs.forEach(([path, data, merge]) => db.server.put(path, data, merge));
      db.server.tell();
      db.server.committed();
      await db.reach();
      return result;
    }
    throw failure("aborted");
  },
};

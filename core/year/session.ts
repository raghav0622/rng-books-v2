import {
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  query,
  where,
  type DocumentSnapshot,
  type Firestore,
} from "firebase/firestore";
import { APIError } from "@/rng-resource";
import { toFirestorePayload } from "@/schema-utils";
import type { AccountBook } from "../account/_schema";
import type { Company } from "../company/_schema";
import { deviceDb, type DeviceDb } from "../device/deviceDb";
import type { FY } from "../fy/_schema";
import type { Group } from "../group/_schema";
import type { LedgerBook } from "../ledger/_schema";
import { assertDocOwnedByUser, docOwnedByUser } from "../ownership";
import { noteWorkToday } from "../pwa/notify";
import { same } from "../utils/same";
import type { BookEntry, Voucher } from "../voucher/_schema";
import { bookOf, draftOf, headerOf, rowsBelong, storedOps, voucherOf, withDocs, withFreshRows, type StoredOp } from "./docs";
import { YearDraft } from "./draft";
import { fyDoc, isSplitHeader, yearCollection } from "./io";
import { mergeLoaded } from "./mergeLoaded";
import { ensureSplitYear, summaryMapFromDocs } from "./migrate";
import type { YearMutatePreload } from "./mutate-preload";
import { unreadable } from "./readEntries";
import { reportSaveFailed, tellUser } from "./saveFailed";
import { changedSince, hasSave, newStamp, saveKey } from "./saves";
import { UNSURE, joined, sendChanges, type Change } from "./send";
import type { FyHeader, YearData, YearStatus } from "./types";
import { assembleYear } from "./watch";

export type YearState = { status: YearStatus; data: YearData };
type Year = FY & { company: Company };

/** How the year is kept on this device: this record, and one for each book's entries. */
type KeptYear = {
  v: 1;
  userId: string;
  header: FyHeader;
  company: Company;
  accounts: Record<string, AccountBook>;
  ledgers: Record<string, LedgerBook>;
  groups: Record<string, Group>;
  /** Entries that are in no book, like the opening capital. */
  loose: Voucher[];
  full?: Full;
};
type KeptRows = { rows: BookEntry[]; stamp?: string };
/** When all books were last read from the server, and how the year stood then. */
type Full = { at: number; key: string };

type Waiting = Change & {
  /** Its name on this device. */
  name: string;
  /** The year before it. Not known when it comes from an earlier visit. */
  before?: YearData;
  kept: boolean;
  /** On the server, or safe on this device while that cannot be reached. False when it was taken back. */
  settled: Deferred<boolean>;
  /** On the server; false when it was taken back. */
  sent: Deferred<boolean>;
};

/** An entry that has no place in the year any more, with the names its books had. */
export type NotSaved = { at: Date; voucher: Voucher; books: string[] };

const START_LIMIT = 2000;
/** News of other devices is waited for this long after opening, not longer. */
const FIRST_ANSWER = 3000;
const READ_LIMIT = 10_000;
const DAY = 24 * 60 * 60 * 1000;
/** Seconds before trying again when the server cannot be reached. */
const AGAIN = [2, 5, 15, 60];
/** The server will not take it, however often it is asked. */
const FINAL = new Set(["permission-denied", "invalid-argument", "not-found", "out-of-range", "unimplemented"]);

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };
function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  return { promise: new Promise<T>((done) => (resolve = done)), resolve };
}
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const offline = () => typeof navigator !== "undefined" && !navigator.onLine;

const LISTS = ["accountsIds", "ledgersIds", "groupIds", "transactionIds"] as const;
const sameLists = (a: FyHeader, b: FyHeader) =>
  LISTS.every((name) => a[name].length === b[name].length && a[name].every((id, i) => id === b[name][i]));
const bookIn = (data: YearData, id: string) => data.accounts[id] ?? data.ledgers[id];
const complete = ({ header, accounts, ledgers, groups }: YearData) =>
  header.accountsIds.every((id) => accounts[id]) && header.ledgersIds.every((id) => ledgers[id]) && header.groupIds.every((id) => groups[id]);
/** Saved by an older version of the app, which does not say what it wrote. */
const isVague = (header: FyHeader) => saveKey(header).endsWith(":");

function emptyYear(): YearData {
  return {
    header: {
      id: "", companyId: "", userId: "", name: "", fyStart: new Date(), fyEnd: new Date(), capitalBackForward: 0, capitalCarryFoward: 0,
      accountsIds: [], ledgersIds: [], groupIds: [], transactionIds: [], storage: "split",
    },
    company: { id: "", name: "", panCard: "", userId: "", fy: [] },
    accounts: {}, ledgers: {}, groups: {}, vouchers: {}, entries: {}, entriesLoaded: {}, entriesStamp: {}, vouchersLoaded: false,
  };
}

let count = 0;

/** The names under which a year is kept on this device. */
export const deviceNames = (userId: string, yearId: string) => ({
  year: `year/${yearId}`,
  rows: `rows/${yearId}/`,
  out: `out/${userId}/${yearId}/`,
  aside: `aside/${userId}/${yearId}/`,
});

/**
 * One open year. It is kept whole on this device, opens from there and is
 * worked on there; the server hears of every change right behind the screen.
 *
 * A change waits on the device until the server has it, so closing the app, or
 * having no internet, does not lose it. The server takes it only if the year is
 * still the one it was made on. If another device saved in between, the new
 * entries are put in beside its entries; nothing of either is written over.
 */
export class YearSession {
  readonly yearId: string;
  readonly userId: string;
  private db: Firestore;
  private device: DeviceDb;
  private saveAfter: number;
  private names: ReturnType<typeof deviceNames>;

  /** What the screen shows. `data` may already hold more: rows read ahead that no page has asked for. */
  private state: YearState = { status: "loading", data: emptyYear() };
  private data = this.state.data;
  private watchers = new Set<() => void>();
  private year: { of: YearData; fy: Year } | null = null;

  private waiting: Waiting[] = [];
  private onWaiting: () => void;
  private last: { settled: Promise<boolean>; sent: Promise<boolean> } = { settled: Promise.resolve(true), sent: Promise.resolve(true) };
  /** The year as the server last told it; null when that is old by now. */
  private server: FyHeader | null = null;
  /** States this year has left behind: a late word of one of them is no news. */
  private past = new Set<string>();
  /** False while the books shown come from an old cache and must be read again. */
  private sure = true;
  private full: Full | undefined;
  /** The year as this device keeps it now. */
  private written: YearData | null = null;

  private started: Promise<void> | null = null;
  private live = false;
  private connected = deferred<void>();
  private answered = deferred<void>();
  private turn: Promise<unknown> = Promise.resolve();
  private working = false;
  private again = false;
  private failures = 0;
  /** After a refusal changes go one at a time, to find the one that is refused. */
  private careful = false;
  private closed = false;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private saving: ReturnType<typeof setTimeout> | null = null;
  private stops = new Map<string, () => void>();

  constructor({ userId, yearId, db, device = deviceDb, saveAfter = 300, onWaiting = () => undefined }: {
    userId: string; yearId: string; db: Firestore; device?: DeviceDb; saveAfter?: number;
    /** Told whenever the number of changes that wait is another one. */
    onWaiting?: () => void;
  }) {
    this.onWaiting = onWaiting;
    this.userId = userId;
    this.yearId = yearId;
    this.db = db;
    this.device = device;
    this.saveAfter = saveAfter;
    this.names = deviceNames(userId, yearId);
  }

  // ---------- what the screen sees ----------

  getState = () => this.state;

  subscribe = (run: () => void) => {
    this.watchers.add(run);
    return () => void this.watchers.delete(run);
  };

  /** Changes the server does not have yet. */
  get unsent() {
    return this.waiting.length;
  }

  /** A change that would be lost if the app closed now. */
  get atRisk() {
    return this.waiting.some((change) => !change.kept);
  }

  /** A change is on its way this moment. */
  get sending() {
    return this.waiting.length > 0 && this.failures === 0 && !offline();
  }

  get watched() {
    return this.watchers.size > 0;
  }

  private wait(changes: Waiting[]) {
    this.waiting = changes;
    this.onWaiting();
  }

  fy = (): Year | null => {
    const { status, data } = this.state;
    if (status !== "ready" || !data.company?.id) return null;
    if (this.year?.of !== data) this.year = { of: data, fy: assembleYear(data) };
    return this.year.fy;
  };

  /** Whether the screen has this book's entries already. */
  hasEntries = (id: string) => this.state.status === "ready" && this.draft(this.state.data).entriesFresh(id);

  getVoucher = (id: string) => this.draft().getVoucher(id);

  /** The year to read into or change; what is shown stays as it is. */
  private draft(data = this.data) {
    const deleted = joined(this.waiting).filter(({ kind, at }) => kind === "delete" && at.startsWith("vouchers/"));
    return new YearDraft(draftOf(data), this.db, new Set(deleted.map(({ at }) => at.split("/")[1])));
  }

  private show(data: YearData, status = this.state.status) {
    this.data = data;
    this.state = { status, data };
    this.watchers.forEach((run) => run());
  }

  /** Rows read ahead become part of what the screen shows. */
  private showAll() {
    if (this.state.data !== this.data) this.show(this.data);
  }

  // ---------- opening ----------

  /** From this device: the books, and changes that are not sent yet. */
  start(): Promise<void> {
    this.started ??= this.fromDevice();
    return this.started;
  }

  private async fromDevice() {
    void wait(FIRST_ANSWER).then(() => this.answered.resolve());
    const reading = this.device.read([this.names.year, this.names.rows, this.names.out]);
    const found = await Promise.race([reading, wait(START_LIMIT).then(() => null)]);
    if (this.closed) return;
    if (!found) {
      // The device is slow: the server is asked instead, and changes that wait here join later.
      void reading.then((late) => this.adopt(late, 0));
      return;
    }
    this.adopt(found, 0);
    const data = this.fromKept(found);
    if (!data) return;
    this.written = data;
    this.show(this.withWaiting(data), "ready");
  }

  private fromKept(found: Map<string, unknown>): YearData | null {
    const kept = found.get(this.names.year) as KeptYear | undefined;
    if (kept?.v !== 1 || kept.userId !== this.userId) return null;
    const { header, company, accounts, ledgers, groups, loose } = kept;
    const data: YearData = {
      header, company, accounts, ledgers, groups,
      vouchers: Object.fromEntries(loose.map((voucher) => [voucher.id, voucher])),
      entries: {}, entriesLoaded: {}, entriesStamp: {}, vouchersLoaded: false,
    };
    const known = new Set(loose.map((voucher) => voucher.id));
    found.forEach((value, name) => {
      if (!name.startsWith(this.names.rows)) return;
      const id = name.slice(this.names.rows.length);
      const { rows, stamp } = value as KeptRows;
      if (!rowsBelong(bookIn(data, id), rows, stamp)) return;
      data.entries[id] = rows;
      data.entriesLoaded[id] = true;
      data.entriesStamp![id] = stamp;
      rows.forEach((row) => known.add(row.id));
    });
    data.transactionsLoaded = header.transactionIds.every((id) => known.has(id));
    this.full = kept.full;
    return data;
  }

  /** The year with the changes that wait, as far as they were made on this very state of it. */
  private withWaiting(data: YearData): YearData {
    for (const change of this.waiting) {
      // In it already, or made on other books than these: that is sorted out with the server.
      if (hasSave(data.header, change.id) || saveKey(data.header) !== change.base) continue;
      change.before = data;
      data = withDocs(data, change.ops);
    }
    return data;
  }

  /** Changes of this year that an earlier visit, or a window closed since, left here. True when some are too young to tell. */
  private adopt(found: Map<string, unknown>, olderThan: number): boolean {
    const known = new Set(this.waiting.map(({ id }) => id));
    const others = Array.from(found).filter(([name, change]) => name.startsWith(this.names.out) && !known.has((change as Change).id));
    const left = others
      .filter(([name]) => Date.now() - madeAt(name) >= olderThan)
      .map(([name, change]): Waiting => ({ ...(change as Change), name, kept: true, settled: deferred<boolean>(), sent: deferred<boolean>() }));
    if (left.length && !this.closed) {
      this.wait([...left, ...this.waiting].sort((a, b) => (a.name < b.name ? -1 : 1)));
      this.wake();
    }
    return left.length < others.length;
  }

  /** Looks for changes no window is sending. A window that is open sends its own within seconds. */
  pickUp = async (olderThan = 20_000): Promise<void> => {
    const tooYoung = this.adopt(await this.device.read([this.names.out]), olderThan);
    if (tooYoung) this.later(olderThan / 1000, () => void this.pickUp(olderThan));
  };

  /** The sign-in is confirmed: from here on the server is asked for news and told of changes. */
  connect() {
    if (this.live || this.closed) return;
    this.live = true;
    this.connected.resolve();
    this.listen();
    void this.start().then(() => {
      if (this.closed) return;
      if (this.state.status === "ready") this.opened();
      else void this.openFromServer();
    });
  }

  private listen() {
    this.stops.set(
      "year",
      onSnapshot(
        fyDoc(this.db, this.yearId),
        { includeMetadataChanges: true },
        (snap) => this.heard(snap),
        // The line is closed for good after an error: ask for a new one later.
        () => this.later(60, () => this.listen())
      )
    );
  }

  private opened() {
    this.stops.set(
      "company",
      onSnapshot(
        doc(this.db, "company", this.data.company.id),
        (snap) => {
          const company = snap.data() as Company | undefined;
          if (!company || !docOwnedByUser(company.userId, this.userId)) return;
          const next = toFirestorePayload(company);
          if (same(next, this.data.company)) return;
          this.show({ ...this.data, company: next });
          this.saveSoon();
        },
        () => undefined
      )
    );
    this.wake();
  }

  /** A year this device does not have yet. */
  private async openFromServer() {
    const readHeader = async () => {
      const snap = await getDoc(fyDoc(this.db, this.yearId));
      const raw = snap.data() as Record<string, unknown> | undefined;
      const mine = !!raw && docOwnedByUser(raw.userId as string | undefined, this.userId) && isSplitHeader(raw);
      return { header: mine ? headerOf(this.yearId, raw) : null, fromCache: !!snap.metadata?.fromCache };
    };
    try {
      let { header, fromCache } = await readHeader();
      // From before books had their own documents, or not there at all.
      if (!header && (await ensureSplitYear(this.db, this.yearId, this.userId))) ({ header, fromCache } = await readHeader());
      // The books after the header, never with it: they may be newer than it says, but not older.
      const [company, books] = header
        ? await Promise.all([getDoc(doc(this.db, "company", header.companyId)).then((snap) => snap.data() as Company | undefined), this.readBooks(getDocs)])
        : [];
      if (this.closed) return;
      if (!header || !books || !company || !docOwnedByUser(company.userId, this.userId)) return this.show(this.data, "missing");
      const data = { ...emptyYear(), header, company: toFirestorePayload(company), ...books.maps };
      this.sure = !fromCache && !books.fromCache;
      // Half a year from an old cache would look as if books were gone.
      if (!this.sure && !complete(data)) throw unreadable();
      if (this.sure) this.full = { at: Date.now(), key: saveKey(header) };
      this.show(this.sure ? this.withWaiting(data) : data, "ready");
      this.saveSoon();
      this.opened();
    } catch {
      if (!this.closed && this.state.status !== "ready") {
        this.show(this.data, "error");
        this.later(AGAIN[Math.min(this.failures++, AGAIN.length - 1)], () => this.state.status === "error" && void this.openFromServer());
      }
    }
  }

  private async readBooks(read: typeof getDocsFromServer) {
    const [accounts, ledgers, groups] = await Promise.all(
      (["accounts", "ledgers", "groups"] as const).map((name) =>
        read(query(yearCollection(this.db, this.yearId, name), where("userId", "==", this.userId)))
      )
    );
    return {
      fromCache: [accounts, ledgers, groups].some((snap) => !!snap.metadata?.fromCache),
      maps: {
        accounts: summaryMapFromDocs<AccountBook>(accounts.docs),
        ledgers: summaryMapFromDocs<LedgerBook>(ledgers.docs),
        groups: summaryMapFromDocs<Group>(groups.docs),
      },
    };
  }

  /** Stops at once. What was not written to the device yet stays unwritten. */
  close() {
    this.closed = true;
    this.stops.forEach((stop) => stop());
    this.timers.forEach((timer) => clearTimeout(timer));
    if (this.saving) clearTimeout(this.saving);
  }

  private later(seconds: number, run: () => void) {
    if (this.closed) return;
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (!this.closed) run();
    }, seconds * 1000);
    this.timers.add(timer);
  }

  // ---------- making a change ----------

  /** One change at a time; the next begins when the first is on the screen and the device. */
  private edit<T>(job: () => Promise<T>): Promise<T> {
    const mine = this.turn.then(job);
    this.turn = mine.catch(() => undefined);
    return mine;
  }

  /** Until the sign-in is confirmed the server cannot be asked for entries this device lacks. */
  private async reachable() {
    if (this.live) return;
    await Promise.race([this.connected.promise, wait(READ_LIMIT)]);
    if (!this.live) throw unreadable();
  }

  mutate = async (fn: (draft: YearDraft) => void | Promise<void>, preload?: YearMutatePreload): Promise<void> => {
    // The books here may be old: hear from the server first, but not for long.
    if (!offline()) await this.answered.promise;
    return this.edit(async () => {
      assertDocOwnedByUser(this.data.header.userId, this.userId);
      const from = this.data;
      const draft = this.draft();
      if (preload?.fullYear) {
        await this.reachable();
        await draft.ensureAllEntries();
        await draft.ensureVouchers();
      } else {
        if (preload?.books?.some((id) => !draft.entriesFresh(id))) {
          await this.reachable();
          await draft.ensureEntries(preload.books);
        }
        if (preload?.vouchers && !draft.data.transactionsLoaded) {
          await this.reachable();
          await draft.ensureTransactions();
        }
      }
      await fn(draft);
      if (!draft.isDirty()) return;
      const change = this.changeOf(draft, from);
      change.before = this.data;
      this.wait([...this.waiting, change]);
      this.last = { settled: change.settled.promise, sent: change.sent.promise };
      this.show({ ...mergeLoaded(draft.data, this.data), company: this.data.company });
      noteWorkToday();
      change.kept = await this.device.write([[change.name, keptChange(change)]]);
      if (offline()) this.wentOffline();
      this.saveSoon();
      this.wake();
    });
  };

  /** Whether the latest change reached the server, or, when that cannot be reached, is safe on this device. */
  whenSaved = (): Promise<boolean> => this.turn.then(() => this.last.settled);

  /** Whether the latest change reached the server. Without a connection this waits for it. */
  whenSent = (): Promise<boolean> => this.turn.then(() => this.last.sent);

  /** The connection is gone: what is safe on this device is saved as far as anyone waits for it. */
  wentOffline = () => {
    const safe = this.waiting.filter((change) => change.kept);
    safe.forEach((change) => change.settled.resolve(true));
    if (safe.length) this.device.keep();
  };

  private changeOf(draft: YearDraft, from: YearData): Waiting {
    const { dirty } = draft;
    const id = newStamp();
    const earlier = new Set(this.waiting.flatMap((change) => change.made));
    const there = new Set([...from.header.transactionIds, ...Object.keys(from.accounts), ...Object.keys(from.ledgers), ...Object.keys(from.groups)]);
    const list = (...sets: Set<string>[]) => sets.flatMap((set) => Array.from(set));
    const made = Array.from(new Set(list(dirty.vouchers, dirty.accounts, dirty.ledgers, dirty.groups).filter((item) => !there.has(item))));
    const old = (item: string) => there.has(item) && !earlier.has(item);
    const own = (book: object | undefined) => {
      const { balance: _balance, transactionCount: _count, lastTransactionDate: _last, entriesStamp: _stamp, transactions: _rows, ...rest } = (book ?? {}) as Record<string, unknown>;
      return rest;
    };
    const { header } = draft.data;
    const other =
      list(dirty.vouchers, dirty.groups, dirty.deleteVouchers, dirty.deleteAccounts, dirty.deleteLedgers, dirty.deleteGroups).some(old) ||
      // A book's name, group or lock, not only what its entries add up to.
      (["accounts", "ledgers"] as const).some((name) => list(dirty[name]).some((item) => old(item) && !same(own(draft.data[name][item]), own(from[name][item])))) ||
      // Entries put in another order.
      (dirty.vouchers.size + dirty.deleteVouchers.size === 0 && list(dirty.entries).some(old)) ||
      !same(header.checkNotes, from.header.checkNotes) ||
      header.capitalBackForward !== from.header.capitalBackForward;
    const base = this.sure ? saveKey(from.header) : UNSURE;
    draft.sign(id);
    count += 1;
    return {
      id, base, made, other,
      ops: storedOps(draft.operations()),
      name: `${this.names.out}${String(Date.now()).padStart(15, "0")}-${String(count).padStart(6, "0")}-${id}`,
      kept: false,
      settled: deferred<boolean>(),
      sent: deferred<boolean>(),
    };
  }

  // ---------- with the server ----------

  private heard(snap: DocumentSnapshot) {
    if (snap.metadata?.fromCache || this.closed) return;
    const raw = snap.data() as Record<string, unknown> | undefined;
    if (!raw) {
      if (this.state.status === "ready") void this.gone();
      return;
    }
    if (!isSplitHeader(raw) || !docOwnedByUser(raw.userId as string | undefined, this.userId)) return;
    const header = headerOf(this.yearId, raw);
    if (this.past.has(saveKey(header))) return;
    this.server = header;
    this.wake();
  }

  /** Brings this device and the server in line: sends what waits, takes what is new. */
  wake = () => {
    if (this.working) this.again = true;
    else void this.work();
  };

  private async work() {
    this.working = true;
    try {
      do {
        this.again = false;
        await this.settle();
      } while (this.again && !this.closed);
      this.failures = 0;
    } catch (error) {
      if (!this.closed) await this.failed(error);
    } finally {
      this.working = false;
    }
  }

  private async settle() {
    if (!this.live || this.closed || offline() || this.state.status !== "ready") return;
    if (this.waiting.length) {
      await this.send();
    } else if (this.server) {
      const there = this.server;
      const here = this.data.header;
      const untold = isVague(there) && !same(there, here);
      if (!this.sure || untold || saveKey(there) !== saveKey(here) || !sameLists(there, here)) {
        const next = await this.readNews(there, this.sure && !untold ? this.data : null);
        await this.edit(async () => (this.waiting.length ? this.putOnTop(next) : this.take(next)));
        this.again = true;
      } else if (!same(there, here)) {
        // The lock, or a note: the books are the same.
        await this.edit(async () => {
          if (!this.waiting.length) this.show({ ...this.data, header: there });
        });
        this.saveSoon();
      }
    } else {
      return;
    }
    this.answered.resolve();
    this.inQuiet();
  }

  private async send() {
    // Those on the screen first; what a window that was closed left goes in beside them.
    const shown = (change: Waiting) => hasSave(this.data.header, change.id);
    const batch = [...this.waiting.filter(shown), ...this.waiting.filter((change) => !shown(change))].slice(0, this.careful ? 1 : undefined);
    const { sent, conflict, gone } = await sendChanges(this.db, this.yearId, this.userId, batch);
    if (this.closed) return;
    if (gone) return this.gone();
    const done = batch.filter((change) => sent.has(change));
    if (done.length) {
      done.forEach((change) => {
        this.past.add(change.base);
        decide(change, true);
      });
      // Not the first of the list: others may have come in before them meanwhile.
      this.wait(this.waiting.filter((change) => !sent.has(change)));
      if (this.server && this.past.has(saveKey(this.server))) this.server = null;
      // The copy with the change in it takes the place of the change.
      await this.writeCopy(done.map((change) => change.name));
    }
    if (!this.waiting.length) this.careful = false;
    if (conflict) {
      // Read this moment: newer than what was heard before, unless that is of a later save.
      if (!this.server || saveKey(this.server) === saveKey(conflict)) this.server = conflict;
      const next = await this.readNews(conflict, this.sure ? this.waiting[0].before ?? null : null);
      await this.edit(() => this.putOnTop(next));
    }
    this.again = this.again || this.waiting.length > 0;
  }

  private async failed(error: unknown) {
    const refused = this.waiting.length > 0 && FINAL.has(String((error as { code?: string })?.code ?? ""));
    if (refused && this.careful) {
      try {
        await this.takeBack(error);
        this.careful = false;
        return;
      } catch {
        // Not reachable now: tried again below.
      }
    }
    if (refused && !this.careful) {
      // Once more, one at a time: it may have been a moment without a valid sign-in, or only one of them.
      this.careful = true;
      this.later(0.7, this.wake);
      return;
    }
    // Safe on this device; nobody needs to wait for the server.
    this.wentOffline();
    this.later(AGAIN[Math.min(this.failures, AGAIN.length - 1)], this.wake);
    this.failures += 1;
  }

  /** The year as the server has it now. Only what was written since `from` is read, when that is known. */
  private async readNews(header: FyHeader, from: YearData | null): Promise<YearData> {
    // Another window of this browser may have read or written it already.
    const kept = this.fromKept(await this.device.read([this.names.year, this.names.rows]));
    if (kept && !isVague(header) && saveKey(kept.header) === saveKey(header) && sameLists(kept.header, header)) {
      return this.withRows({ ...kept, header }, withFreshRows(kept, this.data));
    }
    const changed = from && changedSince(header, saveKey(from.header));
    if (from && changed) {
      const read = async (name: "accounts" | "ledgers" | "groups", id: string, ids: string[]): Promise<StoredOp> => {
        const at = `${name}/${id}`;
        const data = ids.includes(id) ? (await getDocFromServer(doc(yearCollection(this.db, this.yearId, name), id))).data() : undefined;
        return data ? { kind: "set", at, data } : { kind: "delete", at };
      };
      const ops = await Promise.all([
        ...changed.books.flatMap((id) => [read("accounts", id, header.accountsIds), read("ledgers", id, header.ledgersIds)]),
        ...changed.groups.map((id) => read("groups", id, header.groupIds)),
      ]);
      const next = { ...withDocs(from, ops), header };
      if (complete(next)) return this.withRows(next);
    }
    const { maps } = await this.readBooks(getDocsFromServer);
    this.full = { at: Date.now(), key: saveKey(header) };
    return this.withRows({ ...emptyYear(), company: this.data.company, header, ...maps });
  }

  /** `next` with the entries this device has; those written since are read again. */
  private async withRows(next: YearData, from = this.data): Promise<YearData> {
    const bare = { ...next, entries: {}, entriesLoaded: {}, entriesStamp: {}, vouchers: {}, vouchersLoaded: false, transactionsLoaded: false };
    const draft = new YearDraft(withFreshRows(bare, from), this.db);
    if (from.transactionsLoaded) await draft.ensureTransactions();
    else await draft.ensureEntries(Object.keys(from.entriesLoaded).filter((id) => bookIn(next, id)));
    return draft.data;
  }

  private take(next: YearData) {
    const [was, is] = [saveKey(this.data.header), saveKey(next.header)];
    if (was !== is) this.past.add(was);
    this.past.delete(is);
    this.sure = true;
    this.show({ ...next, company: this.data.company });
    this.saveSoon();
  }

  /**
   * Another device saved first. Its books come in, and what was new here goes in
   * beside them. A change of something older is not done over the other's work.
   */
  private async putOnTop(fresh: YearData) {
    const old = this.waiting;
    const names = this.data;
    const news = newIn(old);
    const draft = new YearDraft(withFreshRows(fresh, this.data), this.db);
    const { locked } = fresh.header;
    if (!locked) await draft.ensureEntries(news.vouchers.flatMap((voucher) => booksOf(voucher)).filter((id) => bookIn(fresh, id)));
    const from = draftOf(draft.data);
    const left = locked ? news.vouchers : draft.bringIn(news);

    // What came in meanwhile, from a window that was closed, has its turn next.
    const late = this.waiting.filter((one) => !old.includes(one));
    this.waiting = [];
    this.sure = true;
    const change = draft.isDirty() ? this.changeOf(draft, from) : null;
    if (change) change.before = from;
    this.wait([...(change ? [change] : []), ...late]);
    old.forEach((one) => {
      if (!change || one.other || left.length) return decide(one, !one.other && !left.length);
      void change.settled.promise.then(one.settled.resolve);
      void change.sent.promise.then(one.sent.resolve);
    });
    this.past.add(saveKey(this.data.header));
    this.past.delete(saveKey(fresh.header));
    this.show({ ...withFreshRows(draft.data, this.data), company: this.data.company });
    this.written = null;
    // One write: at no moment is an entry in neither place.
    const kept = await this.device.write(
      [...(change ? [[change.name, keptChange(change)] as [string, unknown]] : []), ...this.aside(left, names)],
      old.map(({ name }) => name)
    );
    if (change) change.kept = kept;
    this.saveSoon();

    const lost = old.some((one) => one.other);
    if (!lost && !left.length) return;
    tellUser(
      [
        locked ? "This year was locked on another device." : "Another device saved in this year at the same time.",
        lost ? (locked ? "What you changed or deleted here was not saved." : "New entries are added, but what you changed or deleted here was not saved. Please do it again.") : "",
        left.length ? asideNote(left.length) : "",
      ].filter(Boolean).join(" ")
    );
  }

  /** The server does not take it: the books go back to how they were before. */
  private async takeBack(error: unknown) {
    const back = this.waiting[0].before ?? (await this.readServer());
    await this.edit(async () => {
      const old = this.waiting;
      const { vouchers } = newIn(old);
      this.wait([]);
      this.past.add(saveKey(this.data.header));
      this.past.delete(saveKey(back.header));
      const names = this.data;
      this.show({ ...withFreshRows(back, this.data), company: this.data.company });
      await this.device.write(this.aside(vouchers, names), old.map(({ name }) => name));
      old.forEach((change) => decide(change, false));
      this.saveSoon();
      reportSaveFailed(error, vouchers.length ? asideNote(vouchers.length) : "");
    });
  }

  private async readServer(): Promise<YearData> {
    const raw = (await getDocFromServer(fyDoc(this.db, this.yearId))).data() as Record<string, unknown> | undefined;
    if (!raw) throw new APIError("The year could not be read.");
    return this.readNews(headerOf(this.yearId, raw), null);
  }

  /** The year was deleted on another device. */
  private async gone() {
    const old = this.waiting;
    this.wait([]);
    old.forEach((change) => decide(change, false));
    this.show(this.data, "missing");
    await this.device.write([], [this.names.year, this.names.rows, ...old.map(({ name }) => name)]);
  }

  // ---------- on this device ----------

  /** Entries that could not go into the year: kept to be put back by hand. */
  private aside(vouchers: Voucher[], { accounts, ledgers }: YearData): [string, unknown][] {
    return vouchers.map((voucher) => [
      this.names.aside + voucher.id,
      { at: new Date(), voucher, books: booksOf(voucher).map((id) => (accounts[id] ?? ledgers[id])?.name ?? "") } satisfies NotSaved,
    ]);
  }

  /** Entries made on this device that never reached the year. */
  notSaved = async (): Promise<NotSaved[]> => Array.from((await this.device.read([this.names.aside])).values()) as NotSaved[];

  forgetNotSaved = (ids: string[]) => this.device.write([], ids.map((id) => this.names.aside + id));

  private saveSoon() {
    if (this.saving || this.closed) return;
    this.saving = setTimeout(() => {
      this.saving = null;
      void this.writeCopy();
    }, this.saveAfter);
  }

  /** Writes to the device now what still waits to be written. */
  flush = () => {
    if (!this.saving) return;
    clearTimeout(this.saving);
    this.saving = null;
    void this.writeCopy();
  };

  /** Keeps the year as it is now; only the parts that changed are written. */
  private async writeCopy(drop: string[] = []) {
    const { data, written: was } = this;
    if (this.closed || !this.sure || this.state.status !== "ready") {
      if (drop.length) await this.device.write([], drop);
      return;
    }
    const put: [string, unknown][] = [];
    const head = ["header", "company", "accounts", "ledgers", "groups", "vouchers", "transactionsLoaded"] as const;
    if (!was || head.some((name) => was[name] !== data[name])) put.push([this.names.year, this.keptYear(data)]);
    Object.keys(data.entriesLoaded).forEach((id) => {
      if (was?.entries[id] === data.entries[id]) return;
      const stamp = data.entriesStamp?.[id];
      const rows = data.entries[id] ?? [];
      if (rowsBelong(bookIn(data, id), rows, stamp)) put.push([this.names.rows + id, { rows, stamp } satisfies KeptRows]);
    });
    const gone = was ? Object.keys(was.entries).filter((id) => !data.entries[id]).map((id) => this.names.rows + id) : [this.names.rows];
    // This copy has the waiting changes in it: one that could not be kept before must be kept with it.
    const unkept = this.waiting.filter((change) => !change.kept);
    unkept.forEach((change) => put.push([change.name, keptChange(change)]));
    if (!put.length && !drop.length && was && !gone.length) return;
    this.written = data;
    if (await this.device.write(put, [...gone, ...drop])) unkept.forEach((change) => (change.kept = true));
    else this.written = null;
  }

  private keptYear(data: YearData): KeptYear {
    const { header, company, accounts, ledgers, groups } = data;
    let loose: Voucher[] = [];
    if (data.transactionsLoaded) {
      const inBooks = new Set<string>();
      Object.values(data.entries).forEach((rows) => rows.forEach((row) => inBooks.add(row.id)));
      loose = header.transactionIds.filter((id) => !inBooks.has(id) && data.vouchers[id]).map((id) => data.vouchers[id]);
    }
    return { v: 1, userId: this.userId, header, company, accounts, ledgers, groups, loose, full: this.full };
  }

  // ---------- reading ----------

  private async read(job: (draft: YearDraft) => Promise<void>, ahead = false) {
    await this.connected.promise;
    const from = this.data;
    const draft = this.draft();
    try {
      await job(draft);
    } finally {
      const { data } = draft;
      const found =
        Object.keys(data.entriesLoaded).some((id) => data.entries[id] !== from.entries[id]) ||
        Object.keys(data.vouchers).some((id) => data.vouchers[id] !== from.vouchers[id]) ||
        data.vouchersLoaded !== from.vouchersLoaded ||
        !!data.transactionsLoaded !== !!from.transactionsLoaded;
      if (found && !this.closed) {
        const next = mergeLoaded(this.data, data);
        if (ahead) this.data = next;
        else this.show(next);
        this.saveSoon();
      } else if (!ahead) {
        this.showAll();
      }
    }
  }

  ensureBookEntries = async (id: string) => {
    if (this.draft().entriesFresh(id)) return this.showAll();
    await this.read((draft) => draft.ensureEntries([id]));
  };

  ensureAllEntries = async () => {
    const { header } = this.data;
    const now = this.draft();
    if ([...header.accountsIds, ...header.ledgersIds].every((id) => now.entriesFresh(id))) return this.showAll();
    await this.read((draft) => draft.ensureAllEntries());
  };

  ensureVouchers = async () => {
    if (this.data.transactionsLoaded) return this.showAll();
    await this.read((draft) => draft.ensureTransactions());
  };

  ensureVoucher = (id: string) => this.read((draft) => draft.ensureVoucher(id));

  ensureFullYear = () =>
    this.read(async (draft) => {
      await draft.ensureAllEntries();
      await draft.ensureVouchers();
    });

  /** Looked up afresh: what is on this device may be what lost them. */
  findLost = async (): Promise<Voucher[]> => {
    await this.connected.promise;
    const draft = this.draft({ ...this.data, vouchers: {}, entries: {}, entriesLoaded: {}, vouchersLoaded: false });
    await draft.ensureAllEntries();
    await draft.ensureVouchers();
    return draft.lostEntries();
  };

  private quiet = false;
  /**
   * While nothing else is going on. All entries come to this device once, so
   * every page of the year opens at once from then on. And once a day, if the
   * year was worked on, all books are compared with the server's.
   */
  private inQuiet() {
    const dayOld = () => !!this.full && this.full.key !== saveKey(this.data.header) && Date.now() - this.full.at > DAY;
    if (this.quiet || (this.data.transactionsLoaded && !dayOld())) return;
    this.quiet = true;
    this.later(1, async () => {
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      try {
        if (offline() || !this.sure) return;
        if (!this.data.transactionsLoaded && !saveData) await this.read((draft) => draft.ensureTransactions(), true);
        if (dayOld() && !this.waiting.length) await this.compare();
      } catch {
        // Another time.
      } finally {
        this.quiet = false;
      }
    });
  }

  private async compare() {
    const key = saveKey(this.data.header);
    const { maps } = await this.readBooks(getDocsFromServer);
    if (saveKey(this.data.header) !== key || this.waiting.length || this.closed) return;
    this.full = { at: Date.now(), key };
    if ((["accounts", "ledgers", "groups"] as const).every((name) => same(maps[name], this.data[name]))) {
      this.written = null;
      return this.saveSoon();
    }
    const next = await this.withRows({ ...this.data, ...maps });
    await this.edit(async () => {
      if (!this.waiting.length && saveKey(this.data.header) === key) this.take(next);
    });
  }
}

const decide = (change: Waiting, saved: boolean) => {
  change.settled.resolve(saved);
  change.sent.resolve(saved);
};
const keptChange = ({ id, base, ops, made, other }: Waiting): Change => ({ id, base, ops, made, other });
/** When a waiting change was made, from its name. */
const madeAt = (name: string) => Number(name.split("/").pop()!.split("-")[0]) || 0;
const booksOf = (voucher: Voucher): string[] =>
  [voucher.primaryBook, voucher.secondaryBook].filter((id): id is string => !!id && id !== "capital");

/** What these changes made, as it is after the last of them. */
function newIn(changes: Change[]) {
  const made = new Set(changes.flatMap((change) => change.made));
  const ops = joined(changes).filter((op) => op.kind === "set" && made.has(op.at.split("/")[1]));
  const written = (name: string) => ops.filter((op) => op.at.startsWith(name + "/")).map((op) => op.data!);
  return {
    vouchers: written("vouchers").map(voucherOf),
    groups: written("groups").map((data) => bookOf<Group>(data)),
    accounts: written("accounts").map((data) => bookOf<AccountBook>(data)),
    ledgers: written("ledgers").map((data) => bookOf<LedgerBook>(data)),
  };
}

const asideNote = (many: number) =>
  `${many === 1 ? "1 new entry was" : many + " new entries were"} not added. Find ${many === 1 ? "it" : "them"} in Check books, under Get entries back.`;

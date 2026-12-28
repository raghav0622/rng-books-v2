import { collection, onSnapshot, query, where, type Firestore } from "firebase/firestore";
import { toFirestorePayload } from "@/schema-utils";
import { deviceDb } from "../device/deviceDb";
import { same } from "../utils/same";
import type { Company } from "./_schema";

const NAME = "companies";
type Kept = { userId: string; list: Company[] };

/** The companies of one person: from this device at once, and then as the server has them. */
class CompanyList {
  private list: Company[] | null = null;
  private watchers = new Set<() => void>();
  private stop: (() => void) | null = null;
  private came!: () => void;
  /** Settles as soon as there is a list to show. */
  readonly ready = new Promise<void>((resolve) => (this.came = resolve));

  constructor(readonly userId: string) {
    void deviceDb.read([NAME]).then((found) => {
      const kept = found.get(NAME) as Kept | undefined;
      if (kept?.userId === userId && !this.list) this.show(kept.list);
    });
  }

  get = () => this.list;

  subscribe = (run: () => void) => {
    this.watchers.add(run);
    return () => void this.watchers.delete(run);
  };

  private show(list: Company[]) {
    this.list = list;
    this.came();
    this.watchers.forEach((run) => run());
  }

  /** From here on the server is followed. Only for a confirmed sign-in. */
  connect(db: Firestore) {
    if (this.stop) return;
    this.stop = onSnapshot(
      query(collection(db, "company"), where("userId", "==", this.userId)),
      ({ docs, metadata }) => {
        // What Firestore remembers by itself may be less than what is known here.
        if (metadata.fromCache && !metadata.hasPendingWrites && (this.list || !docs.length)) return;
        const list = docs.map((snap) => toFirestorePayload(snap.data()) as Company);
        if (same(list, this.list)) return;
        this.show(list);
        void deviceDb.write([[NAME, { userId: this.userId, list } satisfies Kept]]);
      },
      () => {
        this.stop = null;
        setTimeout(() => open === this && this.connect(db), 5000);
      }
    );
  }

  close() {
    this.stop?.();
  }
}

let open: CompanyList | null = null;

export function companiesOf(userId: string): CompanyList {
  if (open?.userId !== userId) {
    open?.close();
    open = new CompanyList(userId);
  }
  return open;
}

export function forgetCompanies() {
  open?.close();
  open = null;
}
